import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { tool } from "ai";
import { z } from "zod";
import { publicPath } from "@/i18n/public-path";
import { TRIP_TYPES } from "@/lib/trip-type";
import { TRIP_CATEGORIES } from "@/lib/trip-fields";
import { ARTICLE_CATEGORY_LIST } from "@/lib/article";
import { CONTENT_ACCESS_LEVELS } from "@/lib/content-access";
import { FAQ_PLACEMENTS } from "@/lib/faqs";
import { TESTIMONIAL_MAX_CHARS } from "@/lib/testimonials";
import { EN_SUFFIX, SITE_CONTENT_TAG, SITE_GROUPS, isTranslatable, type SlotGroup } from "@/lib/site-content";
import type { createClient } from "@/lib/supabase/server";

/**
 * EDICION y PUBLICACION desde el asistente. Sin borrar: ningun delete existe aca.
 *
 * Reglas que sostienen esto:
 * - **Todo pide aprobacion**, y la tarjeta muestra el antes -> despues calculado
 *   EN EL SERVIDOR (`vistaPrevia`), leyendo el valor actual de la base: no lo que
 *   el modelo diga que va a cambiar.
 * - **Solo cambia lo que se pide**: cada herramienta actualiza unicamente los
 *   campos recibidos, asi no se pisa nada que el modelo no vio (programa,
 *   galeria, habitaciones, versiones en ingles…).
 * - **Publicar es un campo mas** (`estado`, `publicado`): la tarjeta lo marca
 *   como "SE PUBLICA" o "SE OCULTA" arriba de todo.
 * - Se editan los campos de texto y de datos; las **imagenes, el audio y los
 *   legales** (copia literal de la clienta) siguen siendo del panel.
 * - Cada cambio queda en `ai_agent_log` con lo que cambio.
 */
type Supabase = Awaited<ReturnType<typeof createClient>>;
type Ctx = { supabase: Supabase; userId: string; conversationId: string | null };

/** Escrituras por persona y por dia (Buenos Aires): corta un bucle del modelo. */
const MAX_ESCRITURAS_DIA = 60;

const TRIP_STATUS = ["draft", "open", "closed", "completed"] as const;
const TRIP_STATUS_LABEL: Record<string, string> = {
  draft: "borrador",
  open: "abierto a inscripción",
  closed: "cerrado",
  completed: "realizado",
};

function hoyAR() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
}

export async function anotar(ctx: Ctx, toolName: string, args: Record<string, unknown>, rows: number, error: string | null) {
  const { error: logError } = await ctx.supabase.from("ai_agent_log").insert({
    user_id: ctx.userId,
    conversation_id: ctx.conversationId,
    kind: "write",
    tool: toolName,
    args: args as never,
    rows_returned: rows,
    error,
  });
  if (logError) console.error("[ia] no se pudo escribir ai_agent_log:", logError.message);
}

export async function topeAlcanzado(ctx: Ctx): Promise<string | null> {
  const { count } = await ctx.supabase
    .from("ai_agent_log")
    .select("id", { count: "exact", head: true })
    .eq("user_id", ctx.userId)
    .eq("kind", "write")
    .gte("created_at", `${hoyAR()}T00:00:00-03:00`);
  return (count ?? 0) >= MAX_ESCRITURAS_DIA ? "Llegaste al tope de cambios del asistente por hoy." : null;
}

/** Que idioma quedo tocado, para que el asistente no diga de mas ni de menos. */
function notaIdioma(cambios: Record<string, unknown>) {
  return Object.keys(cambios).some((c) => c.endsWith("_en"))
    ? "Se guardó la versión en inglés."
    : "La versión en inglés no se tocó.";
}

// ---------- vista previa ----------

type Valor = string | number | boolean | null | undefined;

const corto = (v: Valor, max = 90) => {
  if (v === null || v === undefined || v === "") return "(vacío)";
  const t = String(v).replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
};

/** "Campo: antes → después" solo para lo que de verdad cambia. */
function lineasDeCambios(
  actual: Record<string, Valor>,
  nuevos: Record<string, Valor>,
  etiquetas: Record<string, string>
): string[] {
  const lineas: string[] = [];
  for (const [col, nuevo] of Object.entries(nuevos)) {
    if (nuevo === undefined) continue;
    const antes = actual[col];
    if ((antes ?? null) === (nuevo ?? null)) continue;
    const largo = typeof nuevo === "string" && nuevo.length > 90;
    // El ingles lo suele traducir el modelo: quien aprueba lo tiene que leer entero.
    if (largo && col.endsWith("_en")) {
      lineas.push(`${etiquetas[col] ?? col}:\n${nuevo}`);
      continue;
    }
    lineas.push(
      largo
        ? `${etiquetas[col] ?? col}: texto de ${String(antes ?? "").length} → ${nuevo.length} caracteres. Empieza: "${corto(nuevo, 70)}"`
        : `${etiquetas[col] ?? col}: ${corto(antes)} → ${corto(nuevo)}`
    );
  }
  return lineas;
}

export type Previa = { type: "user-approval"; reason: string } | { type: "denied"; reason: string };

export const noEncontrado = (que: string): Previa => ({ type: "denied", reason: `No encontré ${que}.` });
const sinCambios: Previa = { type: "denied", reason: "No hay nada para cambiar: los valores ya son esos." };

export function aprobar(encabezado: string | null, titulo: string, lineas: string[]): Previa {
  if (!lineas.length) return sinCambios;
  return {
    type: "user-approval",
    reason: [encabezado, `Sobre: ${titulo}`, ...lineas].filter(Boolean).join("\n"),
  };
}

// ---------- textos del sitio ----------

const cambioDeTexto = z.object({
  clave: z.string().min(3).describe("Clave exacta, de listar_textos_sitio (sin `.en`)"),
  valor: z.string().min(1).max(4000).optional().describe("Texto nuevo en español. Solo si cambia"),
  valor_en: z.string().min(1).max(4000).optional().describe("Texto nuevo en inglés. Solo si cambia"),
});
type CambioDeTexto = z.infer<typeof cambioDeTexto>;

type FilaDeTexto = {
  key: string;
  titulo: string;
  href: string;
  antes: string | null;
  nuevo: string;
  existe: boolean;
};

/**
 * Valida los cambios contra el registro y los compara con la base. Lo usan la
 * tarjeta y la escritura, asi lo que se aprueba es lo que se guarda.
 */
async function planTextos(
  supabase: Supabase,
  cambios: CambioDeTexto[]
): Promise<{ filas: FilaDeTexto[] } | { error: string }> {
  const { data, error } = await supabase.from("site_content").select("key, value");
  if (error) return { error: `No se pudieron leer los textos: ${error.message}` };
  const actuales = new Map(data.map((row) => [row.key, row.value]));

  const filas = new Map<string, FilaDeTexto>();
  for (const { clave, valor, valor_en } of cambios) {
    const grupo = (SITE_GROUPS as readonly SlotGroup[]).find((g) => g.slots.some((s) => s.key === clave));
    const slot = grupo?.slots.find((s) => s.key === clave);
    if (!grupo || !slot || !isTranslatable(slot)) {
      return { error: `La clave «${clave}» no existe o no es un texto editable. Buscala con listar_textos_sitio.` };
    }

    for (const [idioma, key, nuevo, original] of [
      ["español", clave, valor?.trim(), slot.fallback],
      ["inglés", clave + EN_SUFFIX, valor_en?.trim(), slot.fallbackEn ?? null],
    ] as const) {
      const antes = actuales.get(key) ?? original;
      if (!nuevo || nuevo === antes) continue;
      filas.set(key, {
        key,
        titulo: `${grupo.title} · ${slot.label} (${idioma})`,
        href: grupo.href,
        antes,
        nuevo,
        existe: actuales.has(key),
      });
    }
  }

  if (!filas.size) return { error: "No hay nada para cambiar: los textos ya son esos." };
  return { filas: [...filas.values()] };
}

// ---------- columnas editables ----------

const TRIP_LABELS = {
  title: "Nombre",
  description: "Descripción",
  city: "Ciudad",
  country: "País",
  start_date: "Inicio",
  end_date: "Fin",
  capacity: "Cupo",
  price: "Precio (USD)",
  deposit_amount: "Reserva (USD)",
  category: "Categoría",
  status: "Estado",
  includes: "Qué incluye",
  arrival_notes: "Cómo llegar",
  packing_list: "Qué llevar",
  address: "Dirección",
  title_en: "Nombre (EN)",
  description_en: "Descripción (EN)",
  includes_en: "Qué incluye (EN)",
  arrival_notes_en: "Cómo llegar (EN)",
  packing_list_en: "Qué llevar (EN)",
} as const;

function tripCambios(a: {
  titulo?: string;
  descripcion?: string;
  ciudad?: string;
  pais?: string;
  fecha_inicio?: string;
  fecha_fin?: string;
  cupo?: number;
  precio_usd?: number;
  sena_usd?: number | null;
  categoria?: string;
  estado?: string;
  incluye?: string;
  notas_llegada?: string;
  que_llevar?: string;
  direccion?: string;
  titulo_en?: string;
  descripcion_en?: string;
  incluye_en?: string;
  notas_llegada_en?: string;
  que_llevar_en?: string;
}): Record<string, Valor> {
  return {
    title: a.titulo?.trim(),
    title_en: a.titulo_en?.trim(),
    description: a.descripcion?.trim(),
    description_en: a.descripcion_en?.trim(),
    includes_en: a.incluye_en?.trim(),
    arrival_notes_en: a.notas_llegada_en?.trim(),
    packing_list_en: a.que_llevar_en?.trim(),
    city: a.ciudad?.trim(),
    country: a.pais?.trim(),
    start_date: a.fecha_inicio,
    end_date: a.fecha_fin,
    capacity: a.cupo,
    price: a.precio_usd,
    deposit_amount: a.sena_usd,
    category: a.categoria,
    status: a.estado,
    includes: a.incluye?.trim(),
    arrival_notes: a.notas_llegada?.trim(),
    packing_list: a.que_llevar?.trim(),
    address: a.direccion?.trim(),
  };
}

const ARTICLE_LABELS = {
  title: "Título",
  body: "Texto",
  excerpt: "Extracto",
  category: "Categoría",
  access_level: "Acceso",
  status: "Estado",
  title_en: "Título (inglés)",
  excerpt_en: "Extracto (inglés)",
  body_en: "Texto (inglés)",
} as const;

const TESTIMONIAL_LABELS = {
  quote: "Cita",
  body: "Relato",
  author_name: "Autor",
  author_location: "Lugar",
  placement: "Sección",
  is_published: "Publicado",
  quote_en: "Cita (inglés)",
  body_en: "Relato (inglés)",
  author_location_en: "Lugar (inglés)",
} as const;

const FAQ_LABELS = {
  question: "Pregunta",
  answer: "Respuesta",
  question_en: "Pregunta (inglés)",
  answer_en: "Respuesta (inglés)",
  placement: "Bloque",
  is_published: "Publicada",
} as const;

/** Linea de arriba de todo cuando el cambio publica u oculta algo. */
function avisoPublicacion(antes: Valor, despues: Valor, visible: (v: Valor) => boolean): string | null {
  if (despues === undefined) return null;
  const a = visible(antes);
  const d = visible(despues);
  if (!a && d) return "⚠ SE PUBLICA: va a verse en el sitio.";
  if (a && !d) return "Se OCULTA del sitio.";
  return null;
}

// ---------- herramientas ----------

export function buildEditTools(ctx: Ctx) {
  const { supabase } = ctx;

  return {
    editar_viaje: tool({
      description:
        "Cambia datos de un retiro o sesión que YA EXISTE: nombre, descripción, ciudad, país, fechas, cupo, precio, reserva, categoría, qué incluye, cómo llegar, qué llevar, dirección y ESTADO. Con estado='open' lo PUBLICA (abre inscripciones y se ve en el sitio); 'closed' cierra inscripciones; 'completed' lo marca realizado; 'draft' lo vuelve borrador. Mandá SOLO los campos que cambian. Pide aprobación y muestra el antes → después. No borra, no toca portada, galería, programa ni habitaciones (eso es del panel). Conseguí el id con listar_viajes. Los datos que la persona no dio, preguntalos.",
      inputSchema: z.object({
        id: z.string().uuid().describe("Id de listar_viajes"),
        titulo: z.string().min(2).max(120).optional(),
        descripcion: z.string().max(4000).optional().describe("Texto de la persona, tal cual"),
        ciudad: z.string().min(2).optional(),
        pais: z.string().min(2).optional(),
        fecha_inicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        fecha_fin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        cupo: z.number().int().min(1).max(500).optional(),
        precio_usd: z.number().min(0).optional(),
        sena_usd: z.number().positive().nullable().optional().describe("null = sacar la reserva (se paga completo)"),
        categoria: z.enum(TRIP_CATEGORIES.map((c) => c.value) as [string, ...string[]]).optional(),
        estado: z.enum(TRIP_STATUS).optional().describe("open = publicar/abrir inscripciones"),
        incluye: z.string().max(4000).optional(),
        notas_llegada: z.string().max(4000).optional(),
        que_llevar: z.string().max(4000).optional(),
        direccion: z.string().max(300).optional(),
        titulo_en: z.string().max(120).optional().describe("OBLIGATORIO si cambia `titulo`: el nombre nuevo en INGLÉS"),
        descripcion_en: z.string().max(4000).optional().describe("OBLIGATORIO si cambia `descripcion`: traducción fiel al inglés"),
        incluye_en: z.string().max(4000).optional().describe("OBLIGATORIO si cambia `incluye`"),
        notas_llegada_en: z.string().max(4000).optional().describe("OBLIGATORIO si cambia `notas_llegada`"),
        que_llevar_en: z.string().max(4000).optional().describe("OBLIGATORIO si cambia `que_llevar`"),
      }),
      execute: async ({ id, ...a }) => {
        // El sitio esta en dos idiomas: cambiar un texto en español sin su
        // versión en inglés deja el /en desactualizado, así que se exige el par.
        const pares: [string, string | undefined, string | undefined][] = [
          ["titulo", a.titulo, a.titulo_en],
          ["descripcion", a.descripcion, a.descripcion_en],
          ["incluye", a.incluye, a.incluye_en],
          ["notas_llegada", a.notas_llegada, a.notas_llegada_en],
          ["que_llevar", a.que_llevar, a.que_llevar_en],
        ];
        const falta = pares.find(([, es, en]) => es && !en?.trim());
        if (falta) return { error: `Falta \`${falta[0]}_en\`: el sitio está en español e inglés. Traducí el texto nuevo y volvé a llamar.` };
        const nuevos = tripCambios(a);
        const logArgs = { id, campos: Object.keys(nuevos).filter((k) => nuevos[k] !== undefined) };
        const tope = await topeAlcanzado(ctx);
        if (tope) return { error: tope };

        const { data: actual, error: readError } = await supabase.from("trips").select("*").eq("id", id).maybeSingle();
        if (readError || !actual) return { error: readError?.message ?? "No encontré ese viaje." };

        // Reglas del panel, sobre los valores YA combinados.
        const start = (nuevos.start_date as string | undefined) ?? actual.start_date;
        const end = (nuevos.end_date as string | undefined) ?? actual.end_date;
        const price = (nuevos.price as number | undefined) ?? Number(actual.price);
        const deposit = nuevos.deposit_amount === undefined ? actual.deposit_amount : (nuevos.deposit_amount as number | null);
        const fail = async (error: string) => {
          await anotar(ctx, "editar_viaje", logArgs, 0, error);
          return { error };
        };
        if (end < start) return fail("La fecha de fin no puede ser anterior a la de inicio.");
        if (deposit !== null && deposit !== undefined && !(deposit > 0 && deposit < price)) {
          return fail("La reserva tiene que ser mayor que cero y menor que el precio total.");
        }
        if (typeof nuevos.capacity === "number") {
          const { count } = await supabase
            .from("applications")
            .select("id", { count: "exact", head: true })
            .eq("trip_id", id)
            .eq("status", "approved");
          if ((count ?? 0) > nuevos.capacity) return fail(`Ya hay ${count} reservas aprobadas: el cupo no puede ser menor.`);
        }

        const cambios = Object.fromEntries(Object.entries(nuevos).filter(([, v]) => v !== undefined));
        if (!Object.keys(cambios).length) return fail("No indicaste nada para cambiar.");

        const { error } = await supabase.from("trips").update(cambios as never).eq("id", id);
        if (error) return fail(`No se pudo guardar: ${error.message}`);

        revalidatePath(TRIP_TYPES.retiro.adminPath);
        revalidatePath(TRIP_TYPES.ceremonia.adminPath);
        revalidatePath(publicPath("/viajes"), "page");
        revalidatePath(publicPath("/viajes/[id]"), "page");
        revalidatePath(publicPath("/"), "page");
        await anotar(ctx, "editar_viaje", logArgs, 1, null);
        return {
          actualizado: true,
          id,
          estado: TRIP_STATUS_LABEL[(cambios.status as string) ?? actual.status],
          nota: "Se actualizaron las dos versiones (español e inglés) de los textos que cambiaron.",
          editar_en: `/admin/experiencias/${id}/editar`,
        };
      },
    }),

    editar_articulo: tool({
      description:
        "Cambia un artículo de Contenidos que YA EXISTE: título, texto, extracto, categoría, nivel de acceso y ESTADO. Con estado='published' lo PUBLICA (se ve en la biblioteca); 'draft' lo vuelve borrador. Mandá SOLO lo que cambia. Pide aprobación y muestra el antes → después. El texto nuevo lo pone la persona: usá exactamente lo que te dio, nunca lo inventes. No edita artículos que son un HTML subido, ni imagen ni audio, ni la dirección (slug). No borra. Conseguí el id con listar_articulos.",
      inputSchema: z.object({
        id: z.string().uuid().describe("Id de listar_articulos"),
        titulo: z.string().min(3).max(160).optional(),
        texto: z.string().min(20).max(40000).optional().describe("Reglas: '## ' título, '### ' subtítulo, '- ' viñeta, '> ' cita. Sin HTML."),
        extracto: z.string().max(400).optional(),
        titulo_en: z.string().min(2).max(200).optional().describe("Título en inglés"),
        extracto_en: z.string().max(600).optional().describe("Extracto en inglés"),
        texto_en: z.string().min(20).max(60000).optional().describe("Texto COMPLETO en inglés, con las mismas marcas que el español"),
        categoria: z.enum(ARTICLE_CATEGORY_LIST.map((c) => c.value) as [string, ...string[]]).optional(),
        acceso: z.enum(CONTENT_ACCESS_LEVELS.map((l) => l.value) as [string, ...string[]]).optional(),
        estado: z.enum(["draft", "published"]).optional().describe("published = publicar"),
      }),
      execute: async ({ id, ...a }) => {
        const nuevos: Record<string, Valor> = {
          title: a.titulo?.trim(),
          body: a.texto?.trim(),
          excerpt: a.extracto?.trim(),
          title_en: a.titulo_en?.trim(),
          excerpt_en: a.extracto_en?.trim(),
          body_en: a.texto_en?.trim(),
          category: a.categoria,
          access_level: a.acceso,
          status: a.estado,
        };
        const logArgs = { id, campos: Object.keys(nuevos).filter((k) => nuevos[k] !== undefined) };
        const fail = async (error: string) => {
          await anotar(ctx, "editar_articulo", logArgs, 0, error);
          return { error };
        };
        const tope = await topeAlcanzado(ctx);
        if (tope) return { error: tope };

        const { data: actual, error: readError } = await supabase
          .from("articles")
          .select("id, body_format")
          .eq("id", id)
          .maybeSingle();
        if (readError || !actual) return { error: readError?.message ?? "No encontré ese artículo." };
        if ((nuevos.body !== undefined || nuevos.body_en !== undefined) && actual.body_format === "html") {
          return fail("Este contenido es un HTML subido: el texto se cambia subiendo otro archivo desde Contenidos.");
        }

        const cambios = Object.fromEntries(Object.entries(nuevos).filter(([, v]) => v !== undefined));
        if (!Object.keys(cambios).length) return fail("No indicaste nada para cambiar.");

        const { error } = await supabase.from("articles").update(cambios as never).eq("id", id);
        if (error) return fail(`No se pudo guardar: ${error.message}`);

        revalidatePath(publicPath("/contenidos"), "page");
        revalidatePath(publicPath("/contenidos/[slug]"), "page");
        revalidatePath("/admin/contenidos");
        await anotar(ctx, "editar_articulo", logArgs, 1, null);
        return {
          actualizado: true,
          id,
          estado: (cambios.status as string | undefined) === "published" ? "publicado" : undefined,
          nota: notaIdioma(cambios),
          editar_en: `/admin/contenidos/${id}`,
        };
      },
    }),

    editar_testimonio: tool({
      description:
        "Cambia un testimonio que YA EXISTE: cita, relato, autor, lugar, sección y si está PUBLICADO. Con publicado=true lo PUBLICA (se ve en el sitio). Mandá SOLO lo que cambia. El texto es de quien lo dio: copialo tal cual. La cita no puede pasar de 250 caracteres. Pide aprobación y muestra el antes → después. No borra. Conseguí el id con listar_testimonios.",
      inputSchema: z.object({
        id: z.string().uuid(),
        cita: z.string().min(5).max(TESTIMONIAL_MAX_CHARS).optional(),
        relato: z.string().max(20000).optional(),
        cita_en: z.string().min(5).max(TESTIMONIAL_MAX_CHARS).optional().describe("Cita en inglés"),
        relato_en: z.string().max(30000).optional().describe("Relato completo en inglés"),
        lugar_en: z.string().max(120).optional(),
        autor: z.string().min(2).max(120).optional(),
        lugar: z.string().max(120).optional(),
        seccion: z.enum(["home", "sesiones", "viajes"]).optional().describe("sesiones = banda de Experiencias; home y viajes son archivo (no se ven)"),
        publicado: z.boolean().optional().describe("true = publicar, false = ocultar"),
      }),
      execute: async ({ id, ...a }) => {
        const nuevos: Record<string, Valor> = {
          quote: a.cita?.trim(),
          body: a.relato?.trim(),
          quote_en: a.cita_en?.trim(),
          body_en: a.relato_en?.trim(),
          author_location_en: a.lugar_en?.trim(),
          author_name: a.autor?.trim(),
          author_location: a.lugar?.trim(),
          placement: a.seccion,
          is_published: a.publicado,
        };
        const logArgs = { id, campos: Object.keys(nuevos).filter((k) => nuevos[k] !== undefined) };
        const cambios = Object.fromEntries(Object.entries(nuevos).filter(([, v]) => v !== undefined));
        const tope = await topeAlcanzado(ctx);
        if (tope) return { error: tope };
        if (!Object.keys(cambios).length) {
          await anotar(ctx, "editar_testimonio", logArgs, 0, "sin cambios");
          return { error: "No indicaste nada para cambiar." };
        }

        const { data: existe } = await supabase.from("testimonials").select("id").eq("id", id).maybeSingle();
        if (!existe) return { error: "No encontré ese testimonio." };

        const { error } = await supabase.from("testimonials").update(cambios as never).eq("id", id);
        if (error) {
          await anotar(ctx, "editar_testimonio", logArgs, 0, error.message);
          return { error: `No se pudo guardar: ${error.message}` };
        }
        revalidatePath(publicPath("/"), "page");
        revalidatePath(publicPath("/viajes"), "page");
        revalidatePath("/admin/testimonios");
        await anotar(ctx, "editar_testimonio", logArgs, 1, null);
        return { actualizado: true, id, nota: notaIdioma(cambios), editar_en: `/admin/testimonios/${id}/editar` };
      },
    }),

    editar_faq: tool({
      description:
        "Cambia una pregunta frecuente que YA EXISTE: pregunta, respuesta, bloque y si está PUBLICADA. Con publicada=true la PUBLICA. Mandá SOLO lo que cambia. El texto es de la organización: usá exactamente lo que te dio la persona. Pide aprobación y muestra el antes → después. No borra. Conseguí el id con listar_faqs.",
      inputSchema: z.object({
        id: z.string().uuid(),
        pregunta: z.string().min(3).max(300).optional(),
        respuesta: z.string().min(3).max(8000).optional(),
        pregunta_en: z.string().min(3).max(300).optional().describe("Pregunta en inglés"),
        respuesta_en: z.string().min(3).max(12000).optional().describe("Respuesta en inglés"),
        bloque: z.enum(FAQ_PLACEMENTS.map((p) => p.value) as [string, ...string[]]).optional(),
        publicada: z.boolean().optional(),
      }),
      execute: async ({ id, ...a }) => {
        const nuevos: Record<string, Valor> = {
          question: a.pregunta?.trim(),
          answer: a.respuesta?.trim(),
          question_en: a.pregunta_en?.trim(),
          answer_en: a.respuesta_en?.trim(),
          placement: a.bloque,
          is_published: a.publicada,
        };
        const logArgs = { id, campos: Object.keys(nuevos).filter((k) => nuevos[k] !== undefined) };
        const cambios = Object.fromEntries(Object.entries(nuevos).filter(([, v]) => v !== undefined));
        const tope = await topeAlcanzado(ctx);
        if (tope) return { error: tope };
        if (!Object.keys(cambios).length) {
          await anotar(ctx, "editar_faq", logArgs, 0, "sin cambios");
          return { error: "No indicaste nada para cambiar." };
        }
        const { data: existe } = await supabase.from("faqs").select("id").eq("id", id).maybeSingle();
        if (!existe) return { error: "No encontré esa pregunta." };

        const { error } = await supabase.from("faqs").update(cambios as never).eq("id", id);
        if (error) {
          await anotar(ctx, "editar_faq", logArgs, 0, error.message);
          return { error: `No se pudo guardar: ${error.message}` };
        }
        revalidatePath(publicPath("/faqs"), "page");
        revalidatePath("/admin/faqs");
        await anotar(ctx, "editar_faq", logArgs, 1, null);
        return { actualizado: true, id, nota: notaIdioma(cambios), editar_en: `/admin/faqs/${id}` };
      },
    }),

    cambiar_texto_sitio: tool({
      description:
        "Escribe uno o varios textos de las páginas públicas del sitio (los de Multimedia), en español (`valor`), en inglés (`valor_en`) o en los dos. Sirve para poner un texto nuevo y para guardar traducciones. Las claves y los textos actuales salen de listar_textos_sitio: leelos ahí primero. Mandá solo el idioma que cambia y juntá todos los cambios del pedido en UNA llamada (hasta 20). Se ve en el sitio al instante. Pide aprobación y muestra los textos completos. No cambia imágenes ni videos.",
      inputSchema: z.object({ cambios: z.array(cambioDeTexto).min(1).max(20) }),
      execute: async ({ cambios }) => {
        const logArgs = { claves: cambios.map((c) => c.clave) };
        const plan = await planTextos(supabase, cambios);
        if ("error" in plan) return { error: plan.error };
        const tope = await topeAlcanzado(ctx);
        if (tope) return { error: tope };

        const guardados: string[] = [];
        let fallo: string | null = null;
        for (const fila of plan.filas) {
          // Sin upsert: el grant de columna deja actualizar solo `value`.
          const { error } = fila.existe
            ? await supabase.from("site_content").update({ value: fila.nuevo }).eq("key", fila.key)
            : await supabase.from("site_content").insert({ key: fila.key, value: fila.nuevo });
          if (error) {
            fallo = `${fila.titulo}: ${error.message}`;
            break;
          }
          guardados.push(fila.titulo);
        }

        if (guardados.length) {
          // Route Handler: `updateTag` solo existe en Server Actions. `expire: 0`
          // vence el cache al instante, como el panel (la clienta mira enseguida).
          revalidateTag(SITE_CONTENT_TAG, { expire: 0 });
          for (const href of new Set(plan.filas.map((f) => f.href))) {
            revalidatePath(publicPath(href), "page");
          }
        }
        await anotar(ctx, "cambiar_texto_sitio", logArgs, guardados.length, fallo);
        if (fallo) {
          return { error: `No se pudo guardar ${fallo}. ${guardados.length ? `Sí se guardaron: ${guardados.join(", ")}.` : "No se guardó nada."}` };
        }
        return { actualizado: true, guardados };
      },
    }),
  };
}

// ---------- aprobacion con vista previa ----------

/**
 * `toolApproval` de las herramientas de edicion: lee el valor ACTUAL y arma el
 * "antes → despues" que ve quien aprueba. Si el objeto no existe o no hay nada
 * que cambiar, deniega sin molestar a la persona.
 */
export function buildEditApprovals(ctx: Ctx) {
  const { supabase } = ctx;

  return {
    editar_viaje: async (a: Parameters<typeof tripCambios>[0] & { id: string }): Promise<Previa> => {
      const { data } = await supabase.from("trips").select("*").eq("id", a.id).maybeSingle();
      if (!data) return noEncontrado("ese viaje");
      const nuevos = tripCambios(a);
      return aprobar(
        avisoPublicacion(data.status, nuevos.status, (v) => v === "open"),
        data.title,
        lineasDeCambios(data as never, nuevos, { ...TRIP_LABELS, status: "Estado" }).map((l) =>
          l.startsWith("Estado:") ? l.replace(/(draft|open|closed|completed)/g, (m) => TRIP_STATUS_LABEL[m]) : l
        )
      );
    },

    editar_articulo: async (a: {
      id: string;
      titulo?: string;
      texto?: string;
      extracto?: string;
      titulo_en?: string;
      extracto_en?: string;
      texto_en?: string;
      categoria?: string;
      acceso?: string;
      estado?: string;
    }): Promise<Previa> => {
      const { data } = await supabase
        .from("articles")
        .select("title, body, excerpt, title_en, body_en, excerpt_en, category, access_level, status")
        .eq("id", a.id)
        .maybeSingle();
      if (!data) return noEncontrado("ese artículo");
      const nuevos: Record<string, Valor> = {
        title: a.titulo?.trim(),
        body: a.texto?.trim(),
        excerpt: a.extracto?.trim(),
        title_en: a.titulo_en?.trim(),
        excerpt_en: a.extracto_en?.trim(),
        body_en: a.texto_en?.trim(),
        category: a.categoria,
        access_level: a.acceso,
        status: a.estado,
      };
      return aprobar(
        avisoPublicacion(data.status, nuevos.status, (v) => v === "published"),
        data.title,
        lineasDeCambios(data as never, nuevos, ARTICLE_LABELS)
      );
    },

    editar_testimonio: async (a: {
      id: string;
      cita?: string;
      relato?: string;
      cita_en?: string;
      relato_en?: string;
      lugar_en?: string;
      autor?: string;
      lugar?: string;
      seccion?: string;
      publicado?: boolean;
    }): Promise<Previa> => {
      const { data } = await supabase.from("testimonials").select("*").eq("id", a.id).maybeSingle();
      if (!data) return noEncontrado("ese testimonio");
      const nuevos: Record<string, Valor> = {
        quote: a.cita?.trim(),
        body: a.relato?.trim(),
        quote_en: a.cita_en?.trim(),
        body_en: a.relato_en?.trim(),
        author_location_en: a.lugar_en?.trim(),
        author_name: a.autor?.trim(),
        author_location: a.lugar?.trim(),
        placement: a.seccion,
        is_published: a.publicado,
      };
      return aprobar(
        avisoPublicacion(data.is_published, nuevos.is_published, (v) => v === true),
        data.author_name,
        lineasDeCambios(data as never, nuevos, TESTIMONIAL_LABELS)
      );
    },

    editar_faq: async (a: {
      id: string;
      pregunta?: string;
      respuesta?: string;
      pregunta_en?: string;
      respuesta_en?: string;
      bloque?: string;
      publicada?: boolean;
    }): Promise<Previa> => {
      const { data } = await supabase.from("faqs").select("*").eq("id", a.id).maybeSingle();
      if (!data) return noEncontrado("esa pregunta");
      const nuevos: Record<string, Valor> = {
        question: a.pregunta?.trim(),
        answer: a.respuesta?.trim(),
        question_en: a.pregunta_en?.trim(),
        answer_en: a.respuesta_en?.trim(),
        placement: a.bloque,
        is_published: a.publicada,
      };
      return aprobar(
        avisoPublicacion(data.is_published, nuevos.is_published, (v) => v === true),
        data.question,
        lineasDeCambios(data as never, nuevos, FAQ_LABELS)
      );
    },

    // El texto va COMPLETO y no resumido como en las otras ediciones: puede
    // haberlo escrito o traducido el modelo, y quien aprueba tiene que leerlo.
    cambiar_texto_sitio: async (a: { cambios: CambioDeTexto[] }): Promise<Previa> => {
      const plan = await planTextos(supabase, a.cambios);
      if ("error" in plan) return { type: "denied", reason: plan.error };
      return {
        type: "user-approval",
        reason: [
          "Se ve en el sitio al instante.",
          ...plan.filas.map((f) => `${f.titulo}\nAntes: ${corto(f.antes)}\nDespués:\n${f.nuevo}`),
        ].join("\n\n"),
      };
    },
  };
}
