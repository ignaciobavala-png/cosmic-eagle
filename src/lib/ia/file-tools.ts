import "server-only";
import { revalidatePath } from "next/cache";
import { tool } from "ai";
import { z } from "zod";
import { publicPath } from "@/i18n/public-path";
import { TRIP_TYPES } from "@/lib/trip-type";
import { anotar, aprobar, noEncontrado, topeAlcanzado, type Previa } from "./edit-tools";
import { ADJUNTO_AUDIO, ADJUNTO_IMAGEN } from "./adjuntos";
import type { createClient } from "@/lib/supabase/server";

/**
 * ADJUNTOS del chat (clip, 09/12/2026): el audio de un artículo y la portada de
 * una experiencia.
 *
 * Cómo viaja un archivo, y por qué así:
 * - **El browser lo sube directo a Storage** (`ChatInterface`), igual que el
 *   panel: por el server action chocaría con el tope de ~4,5MB de Vercel. Las
 *   escrituras en los dos buckets son sólo admin por RLS.
 * - **El modelo nunca ve el archivo**: recibe una línea `[Adjunto: …]` con el
 *   nombre y la ruta en Storage. DeepSeek no acepta archivos y es un tercero.
 * - **La herramienta no confía en la ruta**: la valida contra un patrón fijo
 *   (bucket + carpeta + uuid + extensión) y comprueba que el objeto exista
 *   antes de mostrar la tarjeta. Un modelo no puede apuntar a otra cosa.
 * - El archivo **anterior se borra recién al aprobar**, como en el panel. Si
 *   rechazan, el adjunto queda huérfano en el bucket (mismo costo que el panel).
 */
type Supabase = Awaited<ReturnType<typeof createClient>>;
type Ctx = { supabase: Supabase; userId: string; conversationId: string | null };


const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const AUDIO_RE = new RegExp(`^${ADJUNTO_AUDIO.bucket}/${ADJUNTO_AUDIO.folder}/(${UUID}\\.(?:m4a|mp3|mp4|aac))$`, "i");
const IMAGEN_RE = new RegExp(`^${ADJUNTO_IMAGEN.bucket}/${ADJUNTO_IMAGEN.folder}/(${UUID}\\.(?:webp|jpg|jpeg|png|avif))$`, "i");

type Adjunto = { bucket: string; folder: string; file: string; path: string };

function parseAdjunto(ruta: string, re: RegExp, donde: { bucket: string; folder: string }): Adjunto | null {
  const m = re.exec(ruta.trim());
  if (!m) return null;
  return { bucket: donde.bucket, folder: donde.folder, file: m[1], path: `${donde.folder}/${m[1]}` };
}

/** Que el objeto exista de verdad en el bucket (no sólo que la ruta tenga forma). */
async function existe(supabase: Supabase, a: Adjunto): Promise<boolean> {
  const { data } = await supabase.storage.from(a.bucket).list(a.folder, { search: a.file, limit: 1 });
  return !!data?.some((o) => o.name === a.file);
}

function publicUrl(supabase: Supabase, a: Adjunto) {
  return supabase.storage.from(a.bucket).getPublicUrl(a.path).data.publicUrl;
}

/** Borra el archivo viejo sólo si es nuestro (del mismo bucket). */
async function borrarViejo(supabase: Supabase, bucket: string, url: string | null | undefined) {
  const prefix = `/storage/v1/object/public/${bucket}/`;
  if (!url?.includes(prefix)) return;
  const path = url.split(prefix)[1]?.split("?")[0];
  if (path) await supabase.storage.from(bucket).remove([decodeURIComponent(path)]);
}

const rutaAudio = z
  .string()
  .describe("La ruta del adjunto tal como aparece en la línea [Adjunto: …] del mensaje (empieza con site-assets/articles/audio/)");
const rutaImagen = z
  .string()
  .describe("La ruta del adjunto tal como aparece en la línea [Adjunto: …] del mensaje (empieza con trip-images/ia/)");

export function buildFileTools(ctx: Ctx) {
  const { supabase } = ctx;

  return {
    poner_audio_articulo: tool({
      description:
        "Pone (o reemplaza) el AUDIO de un artículo de Contenidos con un archivo que la persona ADJUNTÓ con el clip. Solo sirve con un adjunto de audio de ESTA conversación: usá exactamente su ruta. Pide aprobación. El audio anterior, si había, se borra al aprobar. Conseguí el id con listar_articulos.",
      inputSchema: z.object({
        articulo_id: z.string().uuid().describe("Id de listar_articulos"),
        adjunto: rutaAudio,
        nombre_archivo: z.string().max(200).optional().describe("El nombre del archivo que figura en la línea del adjunto, para mostrarlo en la tarjeta"),
      }),
      execute: async ({ articulo_id, adjunto, nombre_archivo }) => {
        const logArgs = { articulo_id, adjunto };
        const fail = async (error: string) => {
          await anotar(ctx, "poner_audio_articulo", logArgs, 0, error);
          return { error };
        };
        const tope = await topeAlcanzado(ctx);
        if (tope) return { error: tope };

        const a = parseAdjunto(adjunto, AUDIO_RE, ADJUNTO_AUDIO);
        if (!a) return fail("Esa ruta no es un audio adjuntado en el chat.");
        if (!(await existe(supabase, a))) return fail("No encuentro ese archivo: puede que la subida no haya terminado. Que lo adjunte de nuevo.");

        const { data: actual } = await supabase.from("articles").select("slug, title, audio_url").eq("id", articulo_id).maybeSingle();
        if (!actual) return fail("No encontré ese artículo.");

        const url = publicUrl(supabase, a);
        const { error } = await supabase.from("articles").update({ audio_url: url }).eq("id", articulo_id);
        if (error) return fail(`No se pudo guardar: ${error.message}`);
        if (actual.audio_url && actual.audio_url !== url) await borrarViejo(supabase, ADJUNTO_AUDIO.bucket, actual.audio_url);

        revalidatePath(publicPath("/contenidos"), "page");
        revalidatePath(publicPath("/contenidos/[slug]"), "page");
        revalidatePath("/admin/contenidos");
        await anotar(ctx, "poner_audio_articulo", logArgs, 1, null);
        return {
          actualizado: true,
          articulo: actual.title,
          archivo: nombre_archivo ?? a.file,
          reemplazo: !!actual.audio_url,
          ver_en: `/contenidos/${actual.slug}`,
        };
      },
    }),

    poner_portada_experiencia: tool({
      description:
        "Pone (o reemplaza) la PORTADA de un retiro o sesión con una imagen que la persona ADJUNTÓ con el clip. La imagen ya llega recortada a 16:9 (al centro) y comprimida. Solo sirve con un adjunto de imagen de ESTA conversación: usá exactamente su ruta. Pide aprobación. La portada anterior se borra al aprobar. Si quieren otro encuadre, se ajusta en el panel (Experiencias → Editar). Conseguí el id con listar_viajes.",
      inputSchema: z.object({
        viaje_id: z.string().uuid().describe("Id de listar_viajes"),
        adjunto: rutaImagen,
        nombre_archivo: z.string().max(200).optional(),
      }),
      execute: async ({ viaje_id, adjunto, nombre_archivo }) => {
        const logArgs = { viaje_id, adjunto };
        const fail = async (error: string) => {
          await anotar(ctx, "poner_portada_experiencia", logArgs, 0, error);
          return { error };
        };
        const tope = await topeAlcanzado(ctx);
        if (tope) return { error: tope };

        const a = parseAdjunto(adjunto, IMAGEN_RE, ADJUNTO_IMAGEN);
        if (!a) return fail("Esa ruta no es una imagen adjuntada en el chat.");
        if (!(await existe(supabase, a))) return fail("No encuentro esa imagen: puede que la subida no haya terminado. Que la adjunte de nuevo.");

        const { data: actual } = await supabase.from("trips").select("id, title, image_url").eq("id", viaje_id).maybeSingle();
        if (!actual) return fail("No encontré ese viaje.");

        const url = publicUrl(supabase, a);
        const { error } = await supabase.from("trips").update({ image_url: url }).eq("id", viaje_id);
        if (error) return fail(`No se pudo guardar: ${error.message}`);
        if (actual.image_url && actual.image_url !== url) await borrarViejo(supabase, ADJUNTO_IMAGEN.bucket, actual.image_url);

        revalidatePath(TRIP_TYPES.retiro.adminPath);
        revalidatePath(TRIP_TYPES.ceremonia.adminPath);
        revalidatePath(publicPath("/viajes"), "page");
        revalidatePath(publicPath("/viajes/[id]"), "page");
        revalidatePath(publicPath("/"), "page");
        await anotar(ctx, "poner_portada_experiencia", logArgs, 1, null);
        return {
          actualizado: true,
          viaje: actual.title,
          archivo: nombre_archivo ?? a.file,
          reemplazo: !!actual.image_url,
          editar_en: `/admin/experiencias/${viaje_id}/editar`,
        };
      },
    }),
  };
}

/** Las tarjetas de aprobación: qué se cambia, leído de la base, no del modelo. */
export function buildFileApprovals(ctx: Ctx) {
  const { supabase } = ctx;
  return {
    poner_audio_articulo: async (a: { articulo_id: string; adjunto: string; nombre_archivo?: string }): Promise<Previa> => {
      const adj = parseAdjunto(a.adjunto, AUDIO_RE, ADJUNTO_AUDIO);
      if (!adj) return { type: "denied", reason: "Esa ruta no es un audio adjuntado en el chat." };
      const { data } = await supabase.from("articles").select("title, audio_url").eq("id", a.articulo_id).maybeSingle();
      if (!data) return noEncontrado("ese artículo");
      return aprobar(null, data.title, [
        `Audio: ${data.audio_url ? "el actual (se borra)" : "(sin audio)"} → «${a.nombre_archivo ?? adj.file}»`,
      ]);
    },
    poner_portada_experiencia: async (a: { viaje_id: string; adjunto: string; nombre_archivo?: string }): Promise<Previa> => {
      const adj = parseAdjunto(a.adjunto, IMAGEN_RE, ADJUNTO_IMAGEN);
      if (!adj) return { type: "denied", reason: "Esa ruta no es una imagen adjuntada en el chat." };
      const { data } = await supabase.from("trips").select("title, image_url").eq("id", a.viaje_id).maybeSingle();
      if (!data) return noEncontrado("ese viaje");
      return aprobar(null, data.title, [
        `Portada: ${data.image_url ? "la actual (se borra)" : "(sin portada)"} → «${a.nombre_archivo ?? adj.file}», recortada 16:9 al centro`,
      ]);
    },
  };
}
