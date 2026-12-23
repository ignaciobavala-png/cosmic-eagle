"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  EN_SUFFIX,
  SITE_CONTENT_TAG,
  SITE_GROUPS,
  SITE_SLOTS,
  isSlotKey,
  isTranslatable,
  type Slot,
} from "@/lib/site-content";
import { uploadTripCover } from "@/lib/trip-cover";
import { publicPath } from "@/i18n/public-path";

export type SlotState = { error: string | null };

const BUCKET = "site-assets";
const PUBLIC_PREFIX = `/storage/v1/object/public/${BUCKET}/`;

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

function findSlot(key: string): Slot | null {
  return SITE_SLOTS.find((slot) => slot.key === key) ?? null;
}

/**
 * Invalida el cache de contenido y las rutas que muestran el grupo del slot.
 * El tag alcanza para la lectura, pero las paginas estaticas (/nosotros) hay
 * que revalidarlas igual o siguen sirviendo el HTML viejo.
 *
 * `updateTag` y no `revalidateTag`: el segundo deja servir el valor viejo
 * mientras revalida en background, y aca la clienta guarda y mira el resultado
 * en el acto — tiene que ver lo que acaba de cargar, no lo anterior.
 */
function revalidateSlot(key: string) {
  updateTag(SITE_CONTENT_TAG);

  const group = SITE_GROUPS.find((g) => g.slots.some((s) => s.key === key));
  if (group) revalidatePath(publicPath(group.href), "page");
}

/** Borra el asset anterior si vivia en nuestro bucket, para no dejar huerfanos. */
async function removeStored(supabase: SupabaseClient, url: string | undefined) {
  if (!url?.includes(PUBLIC_PREFIX)) return;

  const path = url.split(PUBLIC_PREFIX)[1]?.split("?")[0];
  if (path) await supabase.storage.from(BUCKET).remove([decodeURIComponent(path)]);
}

async function currentValue(supabase: SupabaseClient, key: string) {
  const { data } = await supabase
    .from("site_content")
    .select("value")
    .eq("key", key)
    .maybeSingle();

  return data?.value;
}

/**
 * Guarda un slot. La key llega del form pero se valida contra el registro: solo
 * se escriben slots que existen en el codigo, nunca una key arbitraria.
 * El upload y el write estan restringidos a admin por RLS, asi que no hace
 * falta chequear el rol aca de nuevo — igual el layout del admin ya lo hizo.
 */
export async function saveSlot(
  _prevState: SlotState,
  formData: FormData
): Promise<SlotState> {
  const key = formData.get("key");
  if (typeof key !== "string" || !isSlotKey(key)) {
    return { error: "Ese contenido no existe." };
  }

  const slot = findSlot(key);
  if (!slot) return { error: "Ese contenido no existe." };

  const supabase = await createClient();

  if (formData.get("lang") === "en") {
    if (!isTranslatable(slot)) return { error: "Este contenido no tiene versión en inglés." };
    return saveEnglish(supabase, key, formData.get("value"));
  }

  const previous = await currentValue(supabase, key);

  let value: string;

  if (slot.type === "image") {
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return { error: "Elige un archivo para subir." };
    }

    const isVideo = file.type.startsWith("video/");

    if (!file.type.startsWith("image/") && !isVideo) {
      return { error: "El archivo tiene que ser una imagen o un video." };
    }

    // Un slot solo acepta video si el registro lo habilita: son los que en el
    // diseño ocupan la pantalla entera. Un video en una foto chica no aporta y
    // gasta egress, que es la cuota que aprieta en el free tier.
    if (isVideo && !slot.video) {
      return { error: "Este espacio solo acepta imágenes." };
    }

    // El bucket es publico y un SVG servido inline puede llevar script adentro.
    // El bucket tambien lo rechaza por `allowed_mime_types`; esto es para que el
    // mensaje diga algo util en vez del error crudo de Storage.
    if (file.type === "image/svg+xml") {
      return { error: "Los SVG no están permitidos. Sube JPG, PNG o WebP." };
    }

    // Llega ya comprimido del browser; el tope es una red de contencion por si
    // la compresion no corrio (formato raro, o el fallback al original). El del
    // video es mas alto porque un clip comprimido pesa mas que una foto, y el
    // bucket corta en 8MB de todos modos (`storage.buckets.file_size_limit`).
    //
    // **Son MEGABYTES, no segundos.** El limite de duracion es otro y vive en
    // `MAX_DURATION_SECONDS` (40). El mensaje decia "prueba con un clip mas
    // corto" y se leia como un tope de duracion: a 1,2 Mbps un clip de 15
    // segundos pesa ~2,3MB y entra de sobra.
    const limitMb = isVideo ? 8 : 5;
    if (file.size > limitMb * 1024 * 1024) {
      return {
        error: isVideo
          ? "El video no puede superar los 8MB. Prueba con un clip más liviano o de menor resolución."
          : "La imagen no puede superar los 5MB.",
      };
    }

    // Normalmente llega WebP (o WebM) del compresor, pero si la compresion
    // fallo sube el original: la extension sale del tipo real, no se asume.
    const ext = file.type.split("/")[1]?.replace("jpeg", "jpg") ?? "webp";
    // Nombre nuevo en cada subida a proposito: con un path fijo por slot la URL
    // no cambia y el CDN sigue sirviendo el asset viejo despues de reemplazarlo.
    const path = `${key}/${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, { contentType: file.type });

    if (uploadError) {
      return { error: "No se pudo subir el archivo. Prueba de nuevo." };
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from(BUCKET).getPublicUrl(path);

    value = publicUrl;
  } else if (slot.type === "boolean") {
    // El checkbox envia "true" cuando esta tildado y nada cuando no lo esta.
    value = formData.get("value") === "true" ? "true" : "false";
  } else if (slot.type === "choice") {
    const raw = formData.get("value");
    const option = slot.options?.find((o) => o.value === raw);
    if (!option) return { error: "Elige una de las opciones." };
    value = option.value;
  } else {
    const raw = formData.get("value");

    if (typeof raw !== "string" || !raw.trim()) {
      return { error: "El texto no puede quedar vacío." };
    }

    // Los saltos de linea son significativos en los titulos (marcan el quiebre
    // en desktop), asi que solo se recortan los extremos.
    value = raw.trim();
  }

  const { error } = previous
    ? await supabase.from("site_content").update({ value }).eq("key", key)
    : await supabase.from("site_content").insert({ key, value });

  if (error) {
    return { error: `No se pudo guardar: ${error.message}` };
  }

  if (slot.type === "image") await removeStored(supabase, previous);

  revalidateSlot(key);
  return { error: null };
}

/**
 * El inglés de un slot de texto: la fila hermana `<key>.en`. Vacío la borra, y
 * la versión en inglés del sitio vuelve a mostrar el castellano — no hay un
 * "original" en inglés al que volver.
 */
async function saveEnglish(
  supabase: SupabaseClient,
  key: string,
  raw: FormDataEntryValue | null
): Promise<SlotState> {
  const enKey = key + EN_SUFFIX;
  const value = typeof raw === "string" ? raw.trim() : "";

  // Nada de `upsert`: el grant de columna deja actualizar sólo `value`, y el
  // ON CONFLICT de PostgREST reescribe también la key.
  const previous = await currentValue(supabase, enKey);

  const { error } = !value
    ? await supabase.from("site_content").delete().eq("key", enKey)
    : previous !== undefined
      ? await supabase.from("site_content").update({ value }).eq("key", enKey)
      : await supabase.from("site_content").insert({ key: enKey, value });

  if (error) return { error: `No se pudo guardar: ${error.message}` };

  revalidateSlot(key);
  return { error: null };
}

/** Vuelve el slot a su valor original: borra la fila y el asset subido. */
export async function resetSlot(
  _prevState: SlotState,
  formData: FormData
): Promise<SlotState> {
  const key = formData.get("key");
  if (typeof key !== "string" || !isSlotKey(key)) {
    return { error: "Ese contenido no existe." };
  }

  const supabase = await createClient();
  const previous = await currentValue(supabase, key);

  const { error } = await supabase.from("site_content").delete().eq("key", key);
  if (error) return { error: `No se pudo restaurar: ${error.message}` };

  await removeStored(supabase, previous);

  revalidateSlot(key);
  return { error: null };
}

/**
 * Portada de un viaje. Vive en `trips.image_url` y no en `site_content`, asi que
 * no pasa por `saveSlot`: es la misma seccion del panel pero otra tabla y otro
 * bucket. La subida la comparte con el form del viaje (`@/lib/trip-cover`).
 */
export async function saveTripCover(
  _prevState: SlotState,
  formData: FormData
): Promise<SlotState> {
  const tripId = formData.get("trip_id");
  if (typeof tripId !== "string" || !tripId) {
    return { error: "Ese viaje no existe." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Elige una imagen para subir." };
  }

  const supabase = await createClient();

  // Se relee la portada actual de la base para poder borrarla despues: el
  // cliente manda solo el id, nunca la URL a borrar.
  const { data: trip } = await supabase
    .from("trips")
    .select("image_url")
    .eq("id", tripId)
    .single();

  if (!trip) return { error: "Ese viaje no existe." };

  const upload = await uploadTripCover(supabase, file, trip.image_url);
  if (upload.error) return { error: upload.error };

  const { error } = await supabase
    .from("trips")
    .update({ image_url: upload.url })
    .eq("id", tripId);

  if (error) return { error: `No se pudo guardar la portada: ${error.message}` };

  // La portada se ve en los dos listados publicos, en el detalle y en el panel.
  revalidatePath(publicPath("/"), "page");
  revalidatePath(publicPath("/viajes"), "page");
  revalidatePath(publicPath("/viajes/[id]"), "page");
  revalidatePath("/admin/multimedia");

  return { error: null };
}
