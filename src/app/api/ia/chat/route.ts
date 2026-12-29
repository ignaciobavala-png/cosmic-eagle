import { createAgentUIStreamResponse } from "ai";
import { createClient } from "@/lib/supabase/server";
import { buildAgent } from "@/lib/ia/agent";
import { cleanPagina } from "@/lib/ia/panel-guide";
import { cargarMemorias } from "@/lib/ia/memory-tools";

/**
 * Chat del agente del panel. El rol sale de LA SESION, en el servidor: nunca de
 * un header ni de algo que mande el cliente. Un request sin sesion de admin
 * muere aca antes de gastar un token.
 *
 * Dinamica por definicion (lee cookies) y sin cache. `maxDuration` cubre varios
 * pasos de herramientas + el razonamiento del modelo.
 */
export const maxDuration = 300;

/** Largo maximo de la conversacion que se acepta (mensajes). */
const MAX_MESSAGES = 60;

/**
 * Largo maximo del mensaje nuevo, en caracteres. Tiene que entrar un articulo
 * entero pegado para traducirlo (el mas largo de la biblioteca ronda los 17.000).
 */
const MAX_CHARS = 40000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Mensajes por persona y por dia. Ajustable con `IA_DAILY_LIMIT` sin tocar codigo. */
const DAILY_LIMIT = Number(process.env.IA_DAILY_LIMIT) || 100;

export async function POST(request: Request) {
  if (!process.env.DEEPSEEK_API_KEY) {
    return Response.json({ error: "El asistente no está configurado." }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "No autorizado" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();
  if (!profile?.is_admin) return Response.json({ error: "No autorizado" }, { status: 403 });

  let body: { messages?: unknown; conversationId?: unknown; pagina?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Pedido inválido" }, { status: 400 });
  }
  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > MAX_MESSAGES) {
    return Response.json({ error: "Pedido inválido" }, { status: 400 });
  }

  // Largo del ultimo mensaje de la persona: un pegado enorme se paga entero.
  const last = body.messages[body.messages.length - 1] as { parts?: { type?: string; text?: string }[] };
  const typed = (last?.parts ?? []).reduce((n, p) => n + (p.type === "text" ? (p.text?.length ?? 0) : 0), 0);
  if (typed > MAX_CHARS) {
    return Response.json({ error: "El mensaje es demasiado largo (tope: 40.000 caracteres). Mandalo en dos partes." }, { status: 413 });
  }

  // Tope diario por persona (dia de Buenos Aires). Cuenta mensajes, no pasos.
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const { count } = await supabase
    .from("ai_agent_log")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("kind", "message")
    .gte("created_at", `${hoy}T00:00:00-03:00`);
  if ((count ?? 0) >= DAILY_LIMIT) {
    return Response.json(
      { error: `Llegaste al tope de ${DAILY_LIMIT} consultas por hoy. Mañana se renueva.` },
      { status: 429 }
    );
  }
  // Se anota ANTES de correr: un turno abortado tambien gasta.
  const conversationId = typeof body.conversationId === "string" ? body.conversationId.slice(0, 64) : null;
  await supabase.from("ai_agent_log").insert({
    user_id: user.id,
    conversation_id: conversationId,
    kind: "message",
    tool: "chat",
  });

  // Lo que el equipo le pidió recordar entre conversaciones (`ai_memories`).
  const memorias = await cargarMemorias({ supabase });

  const agent = buildAgent({
    supabase,
    userId: user.id,
    conversationId,
    pagina: cleanPagina(body.pagina),
    memorias,
  });

  const pagina = cleanPagina(body.pagina);

  return createAgentUIStreamResponse({
    agent,
    uiMessages: body.messages,
    abortSignal: request.signal,
    // Al terminar el turno se guarda la charla completa (mensajes, resultados de
    // herramientas y aprobaciones): es lo que permite retomarla desde el historial.
    onFinish: async ({ messages }) => {
      if (!conversationId || !UUID.test(conversationId)) return;
      const first = messages.find((m) => m.role === "user")?.parts.find((p) => p.type === "text");
      const title = (first && "text" in first ? first.text : "Conversación").replace(/\s+/g, " ").trim().slice(0, 70);
      // NO es un upsert a proposito: `ON CONFLICT DO UPDATE` de PostgREST pisa tambien
      // `id` y `user_id`, y la migracion solo da UPDATE sobre (title, page,
      // messages, updated_at). Postgres lo rechaza con "permission denied" aunque
      // la fila ya exista, y el historial nunca se guardaba. Se actualiza lo
      // permitido y, si la charla es nueva, se inserta.
      const { data: updated, error: updateError } = await supabase
        .from("ai_conversations")
        .update({ messages: messages as never, updated_at: new Date().toISOString() })
        .eq("id", conversationId)
        .select("id");
      let error = updateError;
      if (!error && !updated?.length) {
        ({ error } = await supabase.from("ai_conversations").insert({
          id: conversationId,
          user_id: user.id,
          title: title || "Conversación",
          page: pagina,
          messages: messages as never,
        }));
      }
      if (error) console.error("[ia] no se pudo guardar la conversación:", error.message);
    },
  });
}
