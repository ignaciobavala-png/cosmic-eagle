"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CTA_TONES } from "./CtaLink";
import { TitleRule } from "./TitleRule";

/**
 * La entrada de /viajes: título, selector y descripción, **en ese orden y
 * atados al filtro** (pedidos del 02/12).
 *
 * - El título dice la categoría elegida: «Sesiones y Retiros» con «Todas»,
 *   «Sesiones» o «Retiros» con su filtro.
 * - El selector va debajo del título y antes del texto, así lo primero que
 *   se ve es qué se puede elegir (corrección del 03/10, §2.2). Hasta el 02/12
 *   vivía en `ExperienceFilter`, arriba de las tarjetas, y quedaba DESPUÉS de
 *   la descripción que ya cambiaba con él.
 * - La descripción es la de la organización, literal, en `Viajes.intro.*`.
 *   Con un filtro va entera, sin repetir el nombre que ya está en el título.
 *   **Con «Todas» va sólo el arranque de cada una** —nombre, bajada y primer
 *   párrafo, lado a lado— y un «Ver más» que elige ese filtro: las dos
 *   enteras obligaban a scrollear casi dos pantallas de texto antes de ver
 *   una tarjeta (02/12).
 *
 * **El filtro vive en `?tipo=`**, no en un estado compartido: este componente
 * lo escribe con `history.replaceState` y `ExperienceFilter` lo lee con
 * `useSearchParams`, que Next sincroniza con esas llamadas (mismo mecanismo
 * que `?categoria=` en `/contenidos`). Así la página sigue siendo un Server
 * Component y las tarjetas siguen dentro de su franja dorada.
 */
export type FilterValue = "todas" | "ceremonia" | "retiro";

const FILTERS: FilterValue[] = ["todas", "ceremonia", "retiro"];

// El valor del enum va a `?tipo=`; las claves de mensajes van por el nombre
// de cara a la gente.
export const FILTER_KEY: Record<FilterValue, "todas" | "sesiones" | "retiros"> = {
  todas: "todas",
  ceremonia: "sesiones",
  retiro: "retiros",
};

/** El filtro activo, leído de la URL. Lo comparten la entrada y la cartelera. */
export function useExperienceFilter(): FilterValue {
  const tipo = useSearchParams().get("tipo");
  return tipo === "ceremonia" || tipo === "retiro" ? tipo : "todas";
}

const CHIP =
  "inline-flex items-center rounded-full border-[1.5px] px-5 py-2 text-label-sm uppercase transition-[color,background-color,border-color,box-shadow,transform] duration-[250ms]";

type Block = "sesiones" | "retiros";

export function ExperienceIntro() {
  const t = useTranslations("Viajes");
  const filter = useExperienceFilter();
  const only = filter === "todas" ? undefined : FILTER_KEY[filter] as Block;
  const title = only ? t(`intro.${only}.title`) : t("hero.title");

  function choose(value: FilterValue, top = false) {
    // Sin navegar: compartir o refrescar el link cae en el mismo filtro.
    const url = new URL(window.location.href);
    if (value === "todas") url.searchParams.delete("tipo");
    else url.searchParams.set("tipo", value);
    window.history.replaceState(null, "", url.toString());
    // Desde el «Ver más», que está abajo, se vuelve al título para leer el
    // texto entero desde el principio.
    if (top) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      {/* El filete del título, como en el resto de las secciones (pedido del
          08/10). Va centrado y del color del título. */}
      <div className="mx-auto w-fit">
        <h1 className="text-center font-display text-h2 text-primary-container">
          {title}
        </h1>
        <TitleRule tone="gold" align="center" className="mt-3" />
      </div>

      <div
        role="group"
        aria-label={t("filter.groupLabel")}
        className="mt-8 flex flex-wrap justify-center gap-2"
      >
        {FILTERS.map((option) => {
          const active = filter === option;
          return (
            <button
              key={option}
              type="button"
              onClick={() => choose(option)}
              aria-pressed={active}
              className={`${CHIP} ${
                active
                  ? "border-primary-container bg-primary-container text-[#05125a]"
                  : `hover:scale-[1.04] ${CTA_TONES.gold}`
              }`}
            >
              {t(`filter.${FILTER_KEY[option]}`)}
            </button>
          );
        })}
      </div>

      {only ? (
        <div className="mx-auto mt-12 max-w-narrative">
          <IntroBlock block={only} />
        </div>
      ) : (
        <div className="mx-auto mt-12 grid max-w-5xl gap-12 md:grid-cols-2 md:gap-16">
          {(["sesiones", "retiros"] as const).map((block) => (
            <IntroSummary
              key={block}
              block={block}
              more={t("intro.more")}
              onMore={() => choose(block === "sesiones" ? "ceremonia" : "retiro", true)}
            />
          ))}
        </div>
      )}
    </>
  );
}

/**
 * Con «Todas»: el arranque de un bloque y el link a su texto entero. El link
 * va al pie (`mt-auto`) para que los dos queden a la misma altura aunque los
 * párrafos midan distinto.
 */
function IntroSummary({
  block,
  more,
  onMore,
}: {
  block: Block;
  more: string;
  onMore: () => void;
}) {
  const t = useTranslations(`Viajes.intro.${block}`);
  const [first] = t.raw("paragraphs") as string[];

  return (
    <div className="flex flex-col">
      <h2 className="font-display text-headline-lg text-primary-container">
        {t("title")}
      </h2>
      <p className="mt-1 font-display text-lead italic text-primary-fixed-dim">
        {t("subtitle")}
      </p>
      <p className="mt-5 text-body-md leading-relaxed text-pretty text-primary">
        {first}
      </p>
      <button
        type="button"
        onClick={onMore}
        className="mt-auto self-start pt-4 text-label-sm uppercase tracking-[0.08em] text-primary-container underline decoration-primary-container/40 underline-offset-4 transition-colors hover:decoration-primary-container"
      >
        {more}
      </button>
    </div>
  );
}

/** Con un filtro: el texto entero, sin el nombre (ya está en el título). */
function IntroBlock({ block }: { block: Block }) {
  const t = useTranslations(`Viajes.intro.${block}`);
  const paragraphs = t.raw("paragraphs") as string[];

  return (
    <div>
      <p className="text-center font-display text-lead italic text-primary-fixed-dim">
        {t("subtitle")}
      </p>
      {/* Los párrafos corren en columnas (pedido de Ignacio, 02/12): el
          bloque queda ancho y bajo en vez de angosto y largo, y las tarjetas
          suben. **Un párrafo SÍ puede partirse entre dos columnas**, como en
          una revista: con `break-inside-avoid` las columnas no se balancean y
          una terminaba varios renglones antes que las otras, con un hueco a
          la vista. El margen va entre párrafos y no al pie del último, que
          desbalanceaba igual. En el teléfono es una sola columna. */}
      <div className="mt-5 gap-10 text-body-md leading-relaxed text-pretty text-primary md:columns-2 lg:columns-3 [&>p+p]:mt-4">
        {paragraphs.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>
    </div>
  );
}
