"use client";

import { useActionState, useRef, useState } from "react";
import { CoverFramer } from "@/components/admin/CoverFramer";
import { useCoverCrop } from "@/components/admin/use-cover-crop";
import {
  ARTICLE_CATEGORY_LIST,
  ARTICLE_COVER_ASPECT,
  ARTICLE_COVER_MAX_PX,
  slugify,
} from "@/lib/article";
import { CONTENT_ACCESS_LEVELS } from "@/lib/content-access";
import type { Tables } from "@/lib/supabase/types";
import { EnglishFields } from "@/components/admin/EnglishFields";
import { AudioField } from "./AudioField";
import type { ArticleFormState } from "./actions";

const STATUS_OPTIONS = [
  { value: "draft", label: "Borrador (no se ve en el sitio)" },
  { value: "published", label: "Publicado" },
] as const;

const inputClass =
  "bg-surface-container-low border border-outline-variant rounded-lg px-4 py-2.5 text-on-surface focus:outline-none focus:border-primary-fixed-dim transition-colors";
const labelClass = "text-sm text-on-surface-variant tracking-[0.02em]";

export function ArticleForm({
  article,
  action,
  defaultCategory,
}: {
  article?: Tables<"articles">;
  /** Categoría con la que abre un contenido nuevo. */
  defaultCategory?: string;
  action: (
    prevState: ArticleFormState,
    formData: FormData
  ) => Promise<ArticleFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, { error: null });

  // La direccion se sugiere sola desde el titulo, pero se puede editar. En un
  // articulo ya publicado NO se sigue al titulo: cambiarla rompe el link que
  // ya circulo, asi que ahi solo cambia si la tocan a mano.
  const [title, setTitle] = useState(article?.title ?? "");
  const [slug, setSlug] = useState(article?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(article));

  // Texto con las cinco reglas, o un HTML ya armado que sube la organizacion.
  const [format, setFormat] = useState<"text" | "html">(
    article?.body_format === "html" ? "html" : "text"
  );

  const coverInputRef = useRef<HTMLInputElement>(null);
  const { working: cropping, framerProps, pick } = useCoverCrop({
    aspect: ARTICLE_COVER_ASPECT,
    maxPx: ARTICLE_COVER_MAX_PX,
    inputRef: coverInputRef,
  });

  function handleTitle(event: React.ChangeEvent<HTMLInputElement>) {
    const value = event.target.value;
    setTitle(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  return (
    <form
      action={formAction}
      className="glass-card rounded-2xl p-5 md:p-8 flex flex-col gap-5 max-w-2xl"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="title" className={labelClass}>
          Título
        </label>
        <input
          id="title"
          name="title"
          type="text"
          required
          value={title}
          onChange={handleTitle}
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="slug" className={labelClass}>
          Dirección en el sitio
        </label>
        <div className="flex items-center gap-1 text-sm text-on-surface-variant">
          <span className="shrink-0">/contenidos/</span>
          <input
            id="slug"
            name="slug"
            type="text"
            value={slug}
            onChange={(event) => {
              setSlugTouched(true);
              setSlug(event.target.value);
            }}
            className={`${inputClass} min-w-0 flex-1`}
          />
        </div>
        <p className="text-xs text-on-surface-variant">
          Se arma sola con el título. Si ya compartiste el link de un contenido
          publicado, cambiarla lo rompe.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="excerpt" className={labelClass}>
          Bajada
        </label>
        <textarea
          id="excerpt"
          name="excerpt"
          rows={2}
          defaultValue={article?.excerpt ?? ""}
          className={inputClass}
        />
        <p className="text-xs text-on-surface-variant">
          El resumen corto que se lee en la tarjeta del listado.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="cover" className={labelClass}>
          Portada
        </label>
        {framerProps ? (
          // Con un archivo nuevo elegido, el encuadre REEMPLAZA a la preview:
          // la ventana del recorte ya muestra lo que se va a guardar, y las dos
          // juntas dirian dos veces lo mismo.
          <CoverFramer {...framerProps} className="w-full max-w-80" />
        ) : (
          article?.cover_url && (
            <div className="relative aspect-[16/9] w-full max-w-64 overflow-hidden rounded-lg border border-outline-variant">
              {/* <img> y no next/image: puede ser un blob: y el optimizador no
                  lo puede resolver (mismo caso que TripForm). */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={article.cover_url}
                alt="Portada actual del contenido"
                className="h-full w-full object-cover"
              />
              {/* Zona segura, igual que en las portadas de viaje: lo que queda
                  fuera del 75% central se pierde en el recorte de la tarjeta. */}
              <div className="pointer-events-none absolute inset-[12.5%] border border-dashed border-primary-fixed-dim/60" />
            </div>
          )
        )}
        <input
          ref={coverInputRef}
          id="cover"
          name="cover"
          type="file"
          accept="image/*"
          onChange={pick}
          className="text-sm text-on-surface-variant file:mr-3 file:rounded-lg file:border file:border-outline-variant file:bg-surface-container-low file:px-3 file:py-1.5 file:text-sm file:text-on-surface-variant"
        />
        <p className="text-xs text-on-surface-variant">
          {cropping && "Recortando… "}
          {!cropping && !framerProps && "Se recorta sola a 16:9 y el encuadre se elige al elegir la foto. "}
          {!cropping && article?.cover_url && "Si no eliges una, se mantiene la actual. "}
          {!cropping && !article?.cover_url && !framerProps && "Sin portada la tarjeta va sin imagen."}
        </p>
      </div>

      <AudioField labelClass={labelClass} initialUrl={article?.audio_url ?? null} />

      <AudioField
        labelClass={labelClass}
        initialUrl={article?.audio_url_en ?? null}
        name="audio_url_en"
        label="Audio en inglés (opcional; sin él, en /en suena el de arriba)"
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="category" className={labelClass}>
            Categoría
          </label>
          <select
            id="category"
            name="category"
            defaultValue={article?.category ?? defaultCategory ?? "preparacion"}
            className={inputClass}
          >
            {ARTICLE_CATEGORY_LIST.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="status" className={labelClass}>
            Estado
          </label>
          <select
            id="status"
            name="status"
            defaultValue={article?.status ?? "draft"}
            className={inputClass}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="access_level" className={labelClass}>
          Quién puede leerlo
        </label>
        <select
          id="access_level"
          name="access_level"
          defaultValue={article?.access_level ?? "miembros"}
          className={inputClass}
        >
          {CONTENT_ACCESS_LEVELS.map((level) => (
            <option key={level.value} value={level.value}>
              {level.label} — {level.hint}
            </option>
          ))}
        </select>
        <p className="text-xs text-on-surface-variant">
          Quien no alcanza el nivel igual ve la tarjeta y la portada en la
          biblioteca, con un candado: lo que se guarda es el texto.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="body_format" className={labelClass}>
          Formato del contenido
        </label>
        <select
          id="body_format"
          name="body_format"
          value={format}
          onChange={(event) => setFormat(event.target.value as "text" | "html")}
          className={inputClass}
        >
          <option value="text">Texto (se escribe acá)</option>
          <option value="html">HTML subido (un archivo ya armado)</option>
        </select>
      </div>

      {format === "html" ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="html_file" className={labelClass}>
            Archivo HTML
          </label>
          <input
            id="html_file"
            name="html_file"
            type="file"
            accept=".html,.htm,text/html"
            required={article?.body_format !== "html"}
            className="text-sm text-on-surface-variant file:mr-3 file:rounded-lg file:border file:border-outline-variant file:bg-surface-container-low file:px-3 file:py-1.5 file:text-sm file:text-on-surface-variant"
          />
          <p className="text-xs text-on-surface-variant">
            Hasta 3MB. Se muestra dentro de la página del contenido. Si lleva
            fotos, que estén dentro del archivo (o en links públicos) y
            comprimidas.
            {article?.body_format === "html" &&
              " Si no eliges uno, se mantiene el actual."}
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="body" className={labelClass}>
              Texto
            </label>
            <textarea
              id="body"
              name="body"
              rows={16}
              required
              defaultValue={article?.body_format === "html" ? "" : (article?.body ?? "")}
              className={`${inputClass} font-body leading-relaxed`}
            />
            <p className="text-xs text-on-surface-variant">
              Deja una línea en blanco entre párrafos. Una línea que empiece con{" "}
              <code className="text-primary-fixed-dim">## </code> se ve como
              subtítulo.
            </p>
          </div>
        </>
      )}

      <EnglishFields
        fieldClassName={`${inputClass} w-full`}
        hint="Lo que se ve en la versión en inglés del sitio. Un campo vacío aparece en castellano; el texto sigue las mismas reglas que el de arriba. Un HTML subido es un solo archivo: no tiene versión en inglés."
        fields={[
          { name: "title_en", label: "Title", value: article?.title_en },
          { name: "excerpt_en", label: "Excerpt", value: article?.excerpt_en, rows: 2 },
          ...(format === "text"
            ? [{ name: "body_en", label: "Text", value: article?.body_en, rows: 12 }]
            : []),
        ]}
      />

      {state.error && <p className="text-sm text-error">{state.error}</p>}

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={pending || cropping}
          className="bg-primary-container text-on-primary font-medium tracking-[0.05em] rounded-lg px-6 py-2.5 text-sm hover:bg-primary-fixed transition-colors disabled:opacity-40"
        >
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}
