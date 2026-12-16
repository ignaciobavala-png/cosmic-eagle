import "server-only";
import { tool } from "ai";
import { z } from "zod";
import type { Ctx } from "./tools";

/**
 * La memoria del asistente entre conversaciones (pedido de la organización,
 * 16/12). Tabla `ai_memories` (migración 20261216150000): notas cortas del
 * EQUIPO, no de una persona.
 *
 * - **Se leen en cada request** (`cargarMemorias`, desde la ruta del chat) y van
 *   al final de las instrucciones: el modelo las tiene presentes sin tener que
 *   pedirlas.
 * - **`recordar` y `olvidar` no piden tarjeta de aprobación**: no tocan nada
 *   que vea un viajero ni el sitio, y una tarjeta por cada "acordate" sería
 *   fricción pura. Lo que sí está en las instrucciones es que sólo guarda cuando
 *   se lo piden o después de preguntar.
 * - **Tope `MAX_MEMORIAS`**: todas viajan en cada mensaje y se pagan en tokens.
 */
export const MAX_MEMORIAS = 80;

export type Memoria = { id: string; content: string; created_at: string; autor: string | null };

export async function cargarMemorias(ctx: Pick<Ctx, "supabase">): Promise<Memoria[]> {
  const { data, error } = await ctx.supabase
    .from("ai_memories")
    .select("id, content, created_at, created_by")
    .order("created_at", { ascending: true })
    .limit(MAX_MEMORIAS);
  if (error || !data) {
    if (error) console.error("[ia] no se pudo leer la memoria:", error.message);
    return [];
  }
  const ids = [...new Set(data.map((m) => m.created_by).filter((x): x is string => !!x))];
  const { data: perfiles } = ids.length
    ? await ctx.supabase.from("profiles").select("id, full_name").in("id", ids)
    : { data: [] };
  const nombre = new Map((perfiles ?? []).map((p) => [p.id, p.full_name?.split(" ")[0] ?? null]));
  return data.map((m) => ({
    id: m.id,
    content: m.content,
    created_at: m.created_at,
    autor: m.created_by ? (nombre.get(m.created_by) ?? null) : null,
  }));
}

/** El bloque de las instrucciones con lo que el equipo le pidió recordar. */
export function memoriasParaPrompt(memorias: Memoria[]): string {
  const reglas = `MEMORIA (lo que el equipo te pidió recordar entre conversaciones):
- Cuando la persona te pida que recuerdes algo para adelante ("acordate de…", "de ahora en más…", "siempre que…", "tené en cuenta para la próxima"), guardalo con \`recordar\`: una nota corta, en tercera persona, autocontenida (que se entienda sin la charla). Si dice algo que parece una preferencia o regla duradera pero no pidió que lo recuerdes, preguntá si querés guardarlo; no guardes por tu cuenta.
- No guardes datos personales sensibles (salud, documentos, cuentas bancarias, contraseñas) ni datos que ya están en el sistema (fechas, cupos, precios: esos se consultan con las herramientas, que siempre ganan sobre una nota).
- Si una nota quedó vieja o la persona te pide que la olvides, usá \`olvidar\` con su id. Para corregir una, olvidá la vieja y recordá la nueva.
- Si te preguntan qué recordás, listá las notas de abajo (sin los ids).
- Usá estas notas como contexto en todas las respuestas. Si una nota contradice lo que devuelve una herramienta, gana la herramienta y avisá que la nota parece desactualizada.`;
  if (memorias.length === 0) return `${reglas}\n\nTodavía no hay notas guardadas.`;
  const lista = memorias
    .map((m) => {
      const fecha = m.created_at.slice(0, 10).split("-").reverse().join("/");
      return `- [${m.id}] ${m.content} (${m.autor ?? "alguien del equipo"}, ${fecha})`;
    })
    .join("\n");
  return `${reglas}\n\nNotas guardadas:\n${lista}`;
}

export function buildMemoryTools(ctx: Ctx) {
  async function anotar(toolName: string, args: Record<string, unknown>, error: string | null) {
    const { error: logError } = await ctx.supabase.from("ai_agent_log").insert({
      user_id: ctx.userId,
      conversation_id: ctx.conversationId,
      kind: "write",
      tool: toolName,
      args: args as never,
      rows_returned: error ? 0 : 1,
      error,
    });
    if (logError) console.error("[ia] no se pudo escribir ai_agent_log:", logError.message);
  }

  return {
    recordar: tool({
      description:
        "Guarda una nota en la memoria del asistente para TODAS las conversaciones futuras del equipo. Solo cuando la persona pidió que lo recuerdes (o lo confirmó). Nota corta, autocontenida, en tercera persona.",
      inputSchema: z.object({
        nota: z.string().min(3).max(500).describe("Lo que hay que recordar, autocontenido."),
      }),
      execute: async ({ nota }) => {
        const { count } = await ctx.supabase.from("ai_memories").select("id", { count: "exact", head: true });
        if ((count ?? 0) >= MAX_MEMORIAS) {
          const error = `La memoria está llena (${MAX_MEMORIAS} notas). Hay que olvidar alguna antes de guardar otra.`;
          await anotar("recordar", { nota }, error);
          return { ok: false, error };
        }
        const { data, error } = await ctx.supabase
          .from("ai_memories")
          .insert({ content: nota.trim() })
          .select("id")
          .single();
        await anotar("recordar", { nota }, error?.message ?? null);
        if (error) return { ok: false, error: `No se pudo guardar: ${error.message}` };
        return { ok: true, id: data.id, guardado: nota.trim() };
      },
    }),
    olvidar: tool({
      description: "Borra una nota de la memoria del asistente, por su id (los ids están en la lista de notas de tus instrucciones).",
      inputSchema: z.object({ id: z.string().uuid() }),
      execute: async ({ id }) => {
        const { data, error } = await ctx.supabase.from("ai_memories").delete().eq("id", id).select("content");
        const err = error?.message ?? (data?.length ? null : "No existe una nota con ese id.");
        await anotar("olvidar", { id }, err);
        if (err) return { ok: false, error: err };
        return { ok: true, olvidado: data![0].content };
      },
    }),
  };
}
