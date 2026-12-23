"use client";

import { useActionState, useRef, useState } from "react";
import { Check, ImageUp, RotateCcw } from "lucide-react";
import { compressImage } from "@/lib/compress-image";
import { compressVideo, MAX_DURATION_SECONDS } from "@/lib/compress-video";
import { isVideoUrl } from "@/lib/media";
import { isEnabled, isTranslatable, type Slot } from "@/lib/site-content";
import { resetSlot, saveSlot, type SlotState } from "./actions";

const INITIAL: SlotState = { error: null };

export function SlotEditor({
  slot,
  value,
  edited,
  valueEn,
  translated,
}: {
  slot: Slot;
  /** Valor que se esta mostrando hoy en el sitio (override o el del repo). */
  value: string;
  /** true si hay override cargado: sin esto no se sabe que se puede restaurar. */
  edited: boolean;
  /** Lo que muestra hoy la página en inglés, aunque sea el castellano. */
  valueEn: string;
  /** false si no hay inglés y ahí se está viendo el castellano. */
  translated: boolean;
}) {
  const [state, save, saving] = useActionState(saveSlot, INITIAL);
  const [resetState, reset, resetting] = useActionState(resetSlot, INITIAL);
  const [enState, saveEn, savingEn] = useActionState(saveSlot, INITIAL);

  const isImage = slot.type === "image";
  const isBoolean = slot.type === "boolean";
  const error = state.error ?? resetState.error ?? enState.error;

  return (
    <div className="border-t border-outline-variant/30 px-5 py-5 first:border-t-0 md:px-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-on-surface">{slot.label}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-on-surface-variant">
            {slot.help}
          </p>
        </div>
        {edited && (
          <form action={reset} className="shrink-0">
            <input type="hidden" name="key" value={slot.key} />
            <button
              type="submit"
              disabled={resetting}
              className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-on-surface-variant transition-colors hover:text-primary-fixed-dim disabled:opacity-50"
            >
              <RotateCcw size={13} />
              {resetting ? "Restaurando…" : "Volver al original"}
            </button>
          </form>
        )}
      </div>

      <form action={save} className="mt-3">
        <input type="hidden" name="key" value={slot.key} />

        {isImage ? (
          <ImageField slot={slot} value={value} saving={saving} />
        ) : isBoolean ? (
          <BooleanField value={value} saving={saving} />
        ) : slot.type === "choice" ? (
          <ChoiceField slot={slot} value={value} saving={saving} />
        ) : (
          <TextField slot={slot} value={value} saving={saving} />
        )}
      </form>

      {isTranslatable(slot) && (
        <form action={saveEn} className="mt-3">
          <input type="hidden" name="key" value={slot.key} />
          <input type="hidden" name="lang" value="en" />
          <p className="mb-1.5 text-xs text-on-surface-variant">
            <span className="font-medium text-on-surface">English</span> — lo
            que se ve en la versión en inglés del sitio.{" "}
            {!translated
              ? "Todavía no está traducido: ahí aparece el texto en castellano."
              : slot.fallbackEn
                ? "Si lo vacías y guardas, vuelve el original en inglés."
                : "Si lo vacías y guardas, ahí aparece el texto en castellano."}
          </p>
          <TextField slot={slot} value={valueEn} saving={savingEn} allowEmpty />
        </form>
      )}

      {error && <p className="mt-2 text-xs text-error">{error}</p>}
    </div>
  );
}

function SaveButton({
  saving,
  disabled,
}: {
  saving: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={saving || disabled}
      className="flex shrink-0 items-center gap-1.5 rounded-lg bg-primary-container px-4 py-2 text-sm font-medium text-on-primary transition-opacity hover:opacity-90 disabled:opacity-40"
    >
      <Check size={15} />
      {saving ? "Guardando…" : "Guardar"}
    </button>
  );
}

function TextField({
  slot,
  value,
  saving,
  allowEmpty = false,
}: {
  slot: Slot;
  value: string;
  saving: boolean;
  /** El inglés se puede vaciar: borrarlo es volver al castellano. */
  allowEmpty?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  const [lastValue, setLastValue] = useState(value);

  // Tras guardar, el server manda el valor nuevo por props: si el borrador no
  // se resincroniza, el textarea sigue mostrando lo viejo al restaurar. Se
  // ajusta durante el render (estado derivado) para no encadenar renders.
  if (lastValue !== value) {
    setLastValue(value);
    setDraft(value);
  }

  const dirty = draft.trim() !== value.trim() && (allowEmpty || !!draft.trim());

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      {slot.type === "multiline" ? (
        <textarea
          name="value"
          rows={Math.min(12, Math.max(2, Math.ceil(value.length / 90)))}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="w-full rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-3 py-2 text-sm text-on-surface outline-none focus:border-primary-fixed-dim"
        />
      ) : (
        <input
          type="text"
          name="value"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="w-full rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-3 py-2 text-sm text-on-surface outline-none focus:border-primary-fixed-dim"
        />
      )}
      <SaveButton saving={saving} disabled={!dirty} />
    </div>
  );
}

function BooleanField({
  value,
  saving,
}: {
  value: string;
  saving: boolean;
}) {
  const enabled = isEnabled(value);
  const [checked, setChecked] = useState(enabled);
  const [lastValue, setLastValue] = useState(value);

  // Tras guardar, el server manda el valor nuevo por props: si el estado no se
  // resincroniza, el tilde sigue mostrando lo viejo al restaurar. Se ajusta
  // durante el render (estado derivado) para no encadenar renders.
  if (lastValue !== value) {
    setLastValue(value);
    setChecked(enabled);
  }

  const dirty = checked !== enabled;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label className="flex w-fit cursor-pointer select-none items-center gap-3">
        <input
          type="checkbox"
          name="value"
          value="true"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          className="h-4 w-4 shrink-0 accent-primary-fixed-dim"
        />
        <span className="text-sm text-on-surface">
          {checked ? "Sí, se muestra el texto" : "No, solo la imagen"}
        </span>
      </label>
      <SaveButton saving={saving} disabled={!dirty} />
    </div>
  );
}

function ChoiceField({
  slot,
  value,
  saving,
}: {
  slot: Slot;
  value: string;
  saving: boolean;
}) {
  const [picked, setPicked] = useState(value);
  const [lastValue, setLastValue] = useState(value);

  // Mismo criterio que los otros campos: se resincroniza al guardar o restaurar.
  if (lastValue !== value) {
    setLastValue(value);
    setPicked(value);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {slot.options?.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer select-none items-center gap-2 text-sm text-on-surface"
          >
            <input
              type="radio"
              name="value"
              value={option.value}
              checked={picked === option.value}
              onChange={() => setPicked(option.value)}
              className="h-4 w-4 shrink-0 accent-primary-fixed-dim"
            />
            {option.label}
          </label>
        ))}
      </div>
      <SaveButton saving={saving} disabled={picked === value} />
    </div>
  );
}

function ImageField({
  slot,
  value,
  saving,
}: {
  slot: Slot;
  value: string;
  saving: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [previewIsVideo, setPreviewIsVideo] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  // Distinto de `problem`: no bloquea el guardado (puede terminar entrando
  // igual bajo el límite del bucket), pero avisa ANTES de apretar Guardar en
  // vez de dejar que el error crudo de Storage sea la primera noticia.
  const [fellBack, setFellBack] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [lastValue, setLastValue] = useState(value);

  const acceptsVideo = slot.video === true;

  // Al guardar, el valor nuevo llega por props y la preview local sobra. Se
  // limpia durante el render (estado derivado) para no encadenar renders.
  if (lastValue !== value) {
    setLastValue(value);
    setPreview(null);
    setInfo(null);
    setFellBack(false);
    setProblem(null);
  }

  function attach(file: File) {
    // El input tiene que llevar el archivo comprimido, no el original: es lo
    // que se sube cuando el form hace submit.
    const transfer = new DataTransfer();
    transfer.items.add(file);
    if (inputRef.current) inputRef.current.files = transfer.files;
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setProblem(null);
    setFellBack(false);
    setWorking(true);

    if (file.type.startsWith("video/")) {
      // La recodificacion corre en tiempo real: mientras dura, el boton dice
      // "Comprimiendo" y no hay nada que apurar.
      const result = await compressVideo(file);
      setWorking(false);

      if (!result.ok) {
        setProblem(result.error);
        setPreview(null);
        setInfo(null);
        // Se limpia el input para que no quede el archivo rechazado listo para
        // subir si la clienta le da Guardar igual.
        if (inputRef.current) inputRef.current.value = "";
        return;
      }

      attach(result.file);
      setPreview(URL.createObjectURL(result.file));
      setPreviewIsVideo(true);

      // Comprimido con exito siempre sale en WebM (compress-video.ts). Si el
      // archivo que llego no es ese tipo, `compressVideo` cayo en el fallback
      // silencioso (MediaRecorder no soportado, codec rechazado) y esto es el
      // original tal cual — que facil supera los 8MB del bucket sin que nadie
      // se entere hasta que Guardar tire el error crudo de Storage.
      if (result.file.type !== "video/webm") {
        setFellBack(true);
        setInfo(
          `Este navegador no pudo comprimir el video: se va a subir el original (${formatSize(result.file.size)}). Si supera los 8MB, Guardar va a fallar — probá con otro navegador o un clip más liviano.`
        );
      } else {
        setInfo(
          `${formatSize(file.size)} → ${formatSize(result.file.size)} · listo para subir`
        );
      }
      return;
    }

    const compressed = await compressImage(file, slot.maxPx);
    setWorking(false);

    attach(compressed);
    setPreview(URL.createObjectURL(compressed));
    setPreviewIsVideo(false);

    // Mismo criterio que el video: una compresion exitosa siempre sale en WebP.
    if (compressed.type !== "image/webp") {
      setFellBack(true);
      setInfo(
        `Este navegador no pudo comprimir la imagen: se va a subir el original (${formatSize(compressed.size)}). Si supera los 5MB, Guardar va a fallar.`
      );
    } else {
      setInfo(
        `${formatSize(file.size)} → ${formatSize(compressed.size)} · lista para subir`
      );
    }
  }

  const showVideo = preview ? previewIsVideo : isVideoUrl(value);

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div
        className="w-full shrink-0 overflow-hidden rounded-lg bg-surface-container-lowest sm:w-44"
        style={{ aspectRatio: slot.ratio ?? "16/9" }}
      >
        {!(preview ?? value) ? (
          /* Un slot de imagen puede salir VACIO a proposito (el fondo del panel
             dorado de la home usa un degrade de CSS si nadie sube nada). Sin
             este caso el recuadro renderiza un `<img src="">`, que en el
             browser es una imagen rota. */
          <div className="flex h-full w-full items-center justify-center bg-surface-container px-3 text-center text-xs text-on-surface-variant">
            Sin imagen
          </div>
        ) : showVideo ? (
          <video
            src={preview ?? value}
            muted
            loop
            autoPlay
            playsInline
            className="h-full w-full object-cover"
          />
        ) : (
          /* <img> y no next/image: la preview local es un blob: y el optimizador
             no lo puede resolver. En el admin no hay costo de LCP que cuidar. */
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={preview ?? value}
            alt=""
            className="h-full w-full object-cover"
          />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <label className="flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-outline-variant/60 px-3 py-2 text-sm text-on-surface-variant transition-colors hover:border-primary-fixed-dim hover:text-on-surface">
          <ImageUp size={15} />
          {working
            ? "Preparando…"
            : acceptsVideo
              ? "Elegir imagen o video"
              : "Elegir imagen"}
          <input
            ref={inputRef}
            type="file"
            name="file"
            accept={acceptsVideo ? "image/*,video/*" : "image/*"}
            onChange={handleFile}
            className="sr-only"
          />
        </label>

        {acceptsVideo && !info && !problem && (
          <p className="text-xs text-on-surface-variant">
            También puedes subir un video corto (hasta {MAX_DURATION_SECONDS}{" "}
            segundos). Se reproduce solo, en silencio y en bucle. Comprimirlo
            tarda lo que dura el video.
          </p>
        )}

        {info && (
          <p className={`text-xs ${fellBack ? "text-error" : "text-on-surface-variant"}`}>
            {info}
          </p>
        )}
        {problem && <p className="text-xs text-error">{problem}</p>}

        <div>
          <SaveButton saving={saving || working} disabled={!preview} />
        </div>
      </div>
    </div>
  );
}

function formatSize(bytes: number) {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.round(bytes / 1024)} KB`;
}
