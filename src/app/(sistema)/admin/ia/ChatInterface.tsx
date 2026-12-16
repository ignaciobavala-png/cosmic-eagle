"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithApprovalResponses, type UIMessage } from "ai";
import { FileAudio, ImageIcon, Loader2, Mic, Paperclip, RotateCcw, Send, Square, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/compress-image";
import { TRIP_COVER_ASPECT, TRIP_COVER_MAX_PX } from "@/lib/trip-cover";
import {
  ADJUNTO_AUDIO,
  ADJUNTO_IMAGEN,
  LINEA_ADJUNTO_RE,
  MAX_AUDIO_BYTES,
  MAX_IMAGEN_BYTES,
  lineaAdjunto,
  type AdjuntoTipo,
} from "@/lib/ia/adjuntos";
import { ApprovalCard, CopyButton, HistoryMenu, Prose, ToolLine, esHerramientaDeEscritura } from "./ChatParts";

/**
 * Chat del asistente. Renderiza SOLO las partes `text` y un renglon por cada
 * herramienta que el agente uso: el razonamiento del modelo (`reasoning`) no se
 * muestra. Todo sale como texto de React — nunca HTML — aunque el modelo
 * devuelva markup.
 */
const SUGERENCIAS = [
  "¿Qué viajes y sesiones hay cargados y cuántos lugares quedan?",
  "¿Qué solicitudes están esperando revisión?",
  "¿Hay avisos sin leer en la campanita?",
  "¿En qué retiros y sesiones estuvo cada participante de la última sesión?",
  "¿Qué dice hoy el título de la home?",
  "¿Cuánto llevamos cobrado y qué ocupación tiene cada evento?",
  "Quiero crear una sesión nueva",
];

/** Tipos minimos de la Web Speech API (no vienen en lib.dom). */
type SpeechRec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

/**
 * Dictado por voz, gratis: usa el reconocimiento del navegador (Web Speech API).
 * El texto cae en el cuadro y NO se envia solo: hay que revisarlo, sobre todo los
 * nombres propios. Chrome manda el audio a Google para transcribirlo; en Firefox
 * no existe y el boton no aparece.
 */
function useDictation(onText: (text: string) => void) {
  const recRef = useRef<SpeechRec | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  // false en el servidor y en la hidratacion; despues, lo que diga el navegador.
  const supported = useSyncExternalStore(
    () => () => {},
    () => {
      const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
      return Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition);
    },
    () => false
  );

  useEffect(() => () => recRef.current?.stop(), []);

  function toggle(currentText: string) {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = "es-AR";
    rec.continuous = true;
    rec.interimResults = true;
    const base = currentText ? `${currentText.trimEnd()} ` : "";
    let finals = "";

    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finals += r[0].transcript;
        else interim += r[0].transcript;
      }
      onText(`${base}${finals}${interim}`.trimStart());
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setVoiceError("Permití el micrófono en el navegador para dictar.");
      } else if (e.error !== "no-speech" && e.error !== "aborted") {
        setVoiceError("No se pudo escuchar. Probá de nuevo.");
      }
    };
    rec.onend = () => setListening(false);

    setVoiceError(null);
    recRef.current = rec;
    rec.start();
    setListening(true);
  }

  return { supported, listening, voiceError, toggle };
}

type Adjunto = {
  id: string;
  nombre: string;
  tipo: AdjuntoTipo;
  bytes: number;
  ruta: string | null;
  estado: "subiendo" | "listo" | "error";
  error?: string;
};

/**
 * El clip (09/12/2026). El archivo se sube DESDE EL BROWSER directo a Storage,
 * como en el panel (por el servidor chocaría con el tope de ~4,5MB de Vercel),
 * y al modelo sólo le llega una línea `[Adjunto: …]` con el nombre y la ruta.
 * Las imágenes son portadas: se recortan a 16:9 al centro y se comprimen igual
 * que en el form de experiencias. Ver `src/lib/ia/file-tools.ts`.
 */
function useAdjuntos() {
  const [adjuntos, setAdjuntos] = useState<Adjunto[]>([]);

  async function agregar(files: FileList | null) {
    for (const original of Array.from(files ?? [])) {
      const id = crypto.randomUUID();
      const tipo: AdjuntoTipo | null = original.type.startsWith("audio/") || /\.(m4a|mp3|aac)$/i.test(original.name)
        ? "audio"
        : original.type.startsWith("image/") && original.type !== "image/svg+xml"
          ? "imagen"
          : null;
      const base = { id, nombre: original.name, bytes: original.size, ruta: null };
      if (!tipo) {
        setAdjuntos((l) => [...l, { ...base, tipo: "audio", estado: "error", error: "Solo audio o imagen." }]);
        continue;
      }
      setAdjuntos((l) => [...l, { ...base, tipo, estado: "subiendo" }]);
      const update = (patch: Partial<Adjunto>) => setAdjuntos((l) => l.map((a) => (a.id === id ? { ...a, ...patch } : a)));

      const file = tipo === "imagen" ? await compressImage(original, TRIP_COVER_MAX_PX, TRIP_COVER_ASPECT) : original;
      const max = tipo === "audio" ? MAX_AUDIO_BYTES : MAX_IMAGEN_BYTES;
      if (file.size > max) {
        update({
          estado: "error",
          bytes: file.size,
          error: `Pesa más de ${max / 1024 / 1024} MB.${tipo === "audio" ? " Hay que comprimirlo (pedíselo a Ignacio)." : ""}`,
        });
        continue;
      }

      const donde = tipo === "audio" ? ADJUNTO_AUDIO : ADJUNTO_IMAGEN;
      const ext =
        tipo === "imagen"
          ? (file.type.split("/")[1] ?? "webp").replace("jpeg", "jpg")
          : (original.name.split(".").pop()?.toLowerCase() ?? "m4a");
      const path = `${donde.folder}/${crypto.randomUUID()}.${ext}`;
      const { error } = await createClient()
        .storage.from(donde.bucket)
        .upload(path, file, { contentType: file.type || (tipo === "audio" ? "audio/mp4" : "image/webp") });
      if (error) update({ estado: "error", error: "No se pudo subir. Probá de nuevo." });
      else update({ estado: "listo", bytes: file.size, ruta: `${donde.bucket}/${path}` });
    }
  }

  return {
    adjuntos,
    agregar,
    quitar: (id: string) => setAdjuntos((l) => l.filter((a) => a.id !== id)),
    limpiar: () => setAdjuntos([]),
    subiendo: adjuntos.some((a) => a.estado === "subiendo"),
    listos: adjuntos.filter((a) => a.estado === "listo" && a.ruta),
  };
}

/** Un adjunto ya enviado, dentro del globo del mensaje. */
function ChipAdjunto({ nombre, tipo }: { nombre: string; tipo: string }) {
  const Icon = tipo === "imagen" ? ImageIcon : FileAudio;
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-outline-variant/60 px-2.5 py-1 text-xs">
      <Icon size={12} aria-hidden className="shrink-0" />
      <span className="truncate">{nombre}</span>
    </span>
  );
}

function MessageView({
  message,
  onApproval,
}: {
  message: UIMessage;
  onApproval: (id: string, approved: boolean) => void;
}) {
  const isUser = message.role === "user";
  // Lo que se copia: solo el texto de la respuesta, sin el rastro de herramientas.
  const texto = message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("\n\n")
    .trim();
  return (
    <div className={isUser ? "flex justify-end" : "flex justify-start"}>
      <div
        className={`max-w-[92%] sm:max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? "bg-primary-container/15 text-on-surface"
            : "glass-card text-on-surface-variant"
        }`}
      >
        <div className="space-y-2">
          {message.parts.map((part, i) => {
            if (part.type === "text") {
              if (isUser) {
                // Las líneas `[Adjunto: …]` se dibujan como chip, no como texto.
                const lineas = part.text.split("\n");
                const chips = lineas.map((l) => LINEA_ADJUNTO_RE.exec(l.trim())).filter((m) => m !== null);
                const texto = lineas.filter((l) => !LINEA_ADJUNTO_RE.test(l.trim())).join("\n").trim();
                return (
                  <div key={i} className="space-y-2">
                    {texto && <p className="whitespace-pre-wrap">{texto}</p>}
                    {chips.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {chips.map((m, j) => (
                          <ChipAdjunto key={j} nombre={m[1]} tipo={m[2]} />
                        ))}
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <Prose key={i} text={part.text} />
              );
            }
            if (esHerramientaDeEscritura(part.type)) {
              return <ApprovalCard key={i} part={part as never} onRespond={onApproval} />;
            }
            if (part.type.startsWith("tool-")) {
              return <ToolLine key={i} part={part as { type: string; state?: string; input?: unknown }} />;
            }
            return null; // `reasoning` y el resto no se muestran
          })}
        </div>
        {!isUser && texto && (
          <div className="mt-1.5 -mb-1 flex justify-end">
            <CopyButton text={texto} />
          </div>
        )}
      </div>
    </div>
  );
}

export const SUGERENCIAS_IA = SUGERENCIAS;

/**
 * `variant="page"` es la pantalla completa de /admin/ia; `"bubble"` es el mismo
 * chat dentro de la burbuja flotante (sin marco propio: lo pone la burbuja).
 * `pagina` es la ruta donde esta la persona: el servidor la usa para explicar
 * ESA pantalla. `active` enfoca el cuadro cuando la burbuja se abre.
 */
/**
 * La charla abierta sobrevive a salir del panel (pedido explícito de la
 * organización, 16/12: "se borra todo apenas dejo esa página").
 *
 * Las conversaciones ya se guardaban en `ai_conversations` al terminar cada
 * turno (lo hace `/api/ia/chat`), pero el asistente arrancaba siempre en una
 * charla nueva y vacía: lo guardado sólo aparecía yendo a «Historial». Ahora el
 * navegador recuerda CUÁL era la charla abierta (sólo el id, en
 * `localStorage`) y al volver la trae de la base. Los mensajes viven en la
 * base, no en el navegador: se ven igual desde otra computadora vía Historial.
 * «Nueva conversación» es lo único que la cambia por una vacía.
 */
const CURRENT_KEY = "cej:ia:conversacion-actual";

function rememberConversation(id: string) {
  try {
    localStorage.setItem(CURRENT_KEY, id);
  } catch {}
}

function rememberedConversation(): string | null {
  try {
    return localStorage.getItem(CURRENT_KEY);
  } catch {
    return null;
  }
}

export function ChatInterface({
  variant = "page",
  pagina,
  suggestions = SUGERENCIAS,
  active = true,
  onBusyChange,
}: {
  variant?: "page" | "bubble";
  pagina?: string;
  suggestions?: string[];
  active?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  // Une las llamadas de una misma charla en `ai_agent_log`.
  const [conversationId, setConversationId] = useState(() => crypto.randomUUID());
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // El body se lee en cada envio: la burbuja sigue montada al navegar y la
  // pantalla cambia entre mensaje y mensaje.
  const bodyRef = useRef({ conversationId, pagina });
  useEffect(() => {
    bodyRef.current = { conversationId, pagina };
  }, [conversationId, pagina]);

  // `body` es una funcion que el transporte llama al ENVIAR, no al renderizar:
  // la regla de refs no lo distingue. Sin esto, la ruta y la charla quedarian
  // congeladas en el valor del primer render (y el reenvio tras aprobar un
  // correo no pasaria por `sendMessage`).
  /* eslint-disable react-hooks/refs */
  const [transport] = useState(
    () =>
      new DefaultChatTransport({
        api: "/api/ia/chat",
        body: () => bodyRef.current,
      })
  );
  /* eslint-enable react-hooks/refs */

  const { messages, setMessages, sendMessage, status, stop, error, clearError, addToolApprovalResponse } = useChat({
    transport,
    // Tras aprobar o rechazar un correo, el chat sigue solo.
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });

  // Se marca al primer gesto (enviar, retomar, empezar otra): la charla que se
  // restaura al montar no pisa nada de eso.
  const touched = useRef(false);

  // Retomar una conversacion guardada: se cargan sus mensajes tal cual quedaron.
  function loadConversation(id: string, saved: UIMessage[]) {
    touched.current = true;
    stop();
    clearError();
    setInput("");
    setMessages(saved);
    setConversationId(id);
    rememberConversation(id);
  }

  function newConversation() {
    touched.current = true;
    stop();
    clearError();
    setMessages([]);
    setInput("");
    const id = crypto.randomUUID();
    setConversationId(id);
    rememberConversation(id);
  }

  // Al montar: si había una charla abierta, se retoma desde la base. Si no
  // existe (se borró, o nunca llegó a guardarse un turno) queda la vacía y se
  // recuerda su id. Corre una sola vez: el resto de los cambios de charla pasa
  // por `loadConversation` y `newConversation`.
  useEffect(() => {
    const saved = rememberedConversation();
    if (!saved) {
      rememberConversation(bodyRef.current.conversationId);
      return;
    }
    let cancelled = false;
    createClient()
      .from("ai_conversations")
      .select("messages")
      .eq("id", saved)
      .maybeSingle()
      .then(({ data }) => {
        // Si mientras cargaba ya se escribió o se eligió otra charla, gana eso.
        if (cancelled || touched.current) return;
        if (data && Array.isArray(data.messages)) {
          setMessages(data.messages as unknown as UIMessage[]);
          setConversationId(saved);
        } else {
          rememberConversation(bodyRef.current.conversationId);
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // El servidor contesta con `{ error }` (tope diario, mensaje largo…): se muestra tal cual.
  const errorText = (() => {
    if (!error) return null;
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error) return parsed.error;
    } catch {}
    return "No se pudo obtener la respuesta. Probá de nuevo en un momento.";
  })();

  const dictation = useDictation(setInput);
  const adj = useAdjuntos();
  const fileRef = useRef<HTMLInputElement>(null);

  const busy = status === "submitted" || status === "streaming";

  // El cuadro crece con lo que se escribe o dicta (hasta su maximo).
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [input]);

  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  useEffect(() => {
    if (active && variant === "bubble") inputRef.current?.focus();
  }, [active, variant]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, status]);

  function send(text: string) {
    const lineas = adj.listos.map((a) =>
      lineaAdjunto({ nombre: a.nombre, tipo: a.tipo, bytes: a.bytes, ruta: a.ruta! })
    );
    const value = [text.trim(), ...lineas].filter(Boolean).join("\n");
    if (!value || busy || adj.subiendo) return;
    touched.current = true;
    if (error) clearError();
    sendMessage({ text: value });
    setInput("");
    adj.limpiar();
  }

  return (
    <div
      className={
        variant === "bubble"
          ? "flex h-full min-h-0 flex-col"
          : "glass-card rounded-2xl flex flex-col h-[calc(100dvh-17rem)] min-h-[26rem]"
      }
    >
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4" aria-live="polite">
        <div className="-mt-1 flex items-center justify-between">
          <HistoryMenu
            currentId={conversationId}
            onLoad={loadConversation}
            onDeleted={(id) => {
              if (id === conversationId) newConversation();
            }}
          />
          {messages.length > 0 && (
            <button
              type="button"
              onClick={newConversation}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-on-surface-variant hover:text-on-surface transition-colors"
            >
              <RotateCcw size={12} aria-hidden /> Nueva conversación
            </button>
          )}
        </div>
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm text-on-surface-variant">Probá con alguna de estas:</p>
            <div className="flex flex-wrap justify-center gap-2 max-w-xl">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-full border border-outline-variant/60 px-3.5 py-1.5 text-xs text-on-surface-variant hover:text-on-surface hover:border-primary-fixed-dim/50 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <MessageView
              key={m.id}
              message={m}
              onApproval={(id, approved) => addToolApprovalResponse({ id, approved })}
            />
          ))
        )}

        {status === "submitted" && (
          <p className="flex items-center gap-2 text-xs text-on-surface-variant">
            <Loader2 size={12} className="animate-spin" aria-hidden /> Pensando…
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-error">
            {errorText}
          </p>
        )}
        {dictation.voiceError && (
          <p role="alert" className="text-xs text-error">
            {dictation.voiceError}
          </p>
        )}
        <div ref={bottomRef} />
      </div>

      {adj.adjuntos.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 border-t border-outline-variant/40 px-3 pt-3" aria-label="Archivos adjuntos">
          {adj.adjuntos.map((a) => (
            <li
              key={a.id}
              className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                a.estado === "error" ? "border-error/60 text-error" : "border-outline-variant/60 text-on-surface-variant"
              }`}
            >
              {a.estado === "subiendo" ? (
                <Loader2 size={12} className="shrink-0 animate-spin" aria-hidden />
              ) : a.tipo === "imagen" ? (
                <ImageIcon size={12} className="shrink-0" aria-hidden />
              ) : (
                <FileAudio size={12} className="shrink-0" aria-hidden />
              )}
              <span className="truncate max-w-[14rem]">{a.nombre}</span>
              <span className="shrink-0">
                {a.estado === "subiendo" ? "subiendo…" : a.estado === "error" ? `· ${a.error}` : ""}
              </span>
              {a.estado !== "subiendo" && (
                <button
                  type="button"
                  onClick={() => adj.quitar(a.id)}
                  aria-label={`Quitar ${a.nombre}`}
                  className="shrink-0 hover:text-on-surface"
                >
                  <X size={12} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className={`flex items-end gap-2 p-3 ${adj.adjuntos.length ? "" : "border-t border-outline-variant/40"}`}
      >
        <input
          ref={fileRef}
          type="file"
          accept="audio/*,.m4a,.mp3,image/jpeg,image/png,image/webp,image/avif"
          multiple
          className="hidden"
          onChange={(e) => {
            void adj.agregar(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Adjuntar un audio o una imagen"
          title="Adjuntar: un audio para un artículo o una foto de portada para una experiencia"
          className="rounded-lg border border-outline-variant/60 p-2.5 text-on-surface-variant hover:text-on-surface transition-colors"
        >
          <Paperclip size={16} />
        </button>
        <label htmlFor={variant === "bubble" ? "ia-input-bubble" : "ia-input"} className="sr-only">
          Mensaje para el asistente
        </label>
        <textarea
          id={variant === "bubble" ? "ia-input-bubble" : "ia-input"}
          ref={inputRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          placeholder="Escribí tu consulta…"
          className="flex-1 resize-none rounded-lg border border-outline-variant/60 bg-transparent px-3 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary-fixed-dim/60 focus:outline-none max-h-32"
        />
        {dictation.supported && (
          <button
            type="button"
            onClick={() => dictation.toggle(input)}
            aria-label={dictation.listening ? "Dejar de dictar" : "Dictar con la voz"}
            aria-pressed={dictation.listening}
            title="Dictado por voz (el navegador procesa el audio)"
            className={`rounded-lg border p-2.5 transition-colors ${
              dictation.listening
                ? "border-error text-error animate-pulse"
                : "border-outline-variant/60 text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <Mic size={16} />
          </button>
        )}
        {busy ? (
          <button
            type="button"
            onClick={() => stop()}
            aria-label="Detener"
            className="rounded-lg border border-outline-variant/60 p-2.5 text-on-surface-variant hover:text-on-surface"
          >
            <Square size={16} />
          </button>
        ) : (
          <button
            type="submit"
            disabled={(!input.trim() && adj.listos.length === 0) || adj.subiendo}
            aria-label="Enviar"
            className="rounded-lg bg-primary-container p-2.5 text-on-primary disabled:opacity-40 hover:bg-primary-fixed transition-colors"
          >
            <Send size={16} />
          </button>
        )}
      </form>
    </div>
  );
}
