"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ctaClassName } from "./CtaLink";
import { TitleRule } from "./TitleRule";
import { alignClass } from "@/lib/text-align";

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
 * - La descripción es la de la organización, literal, editable en
 *   /admin/multimedia (slots `viajes.sesiones.*` y `viajes.retiros.*`).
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

/**
 * **Un solo botón en toda la página** (reclamo de la organización, 20/12: había
 * tres — los filtros en píldora Montserrat, el «Ver más» subrayado y el dorado
 * de la tarjeta en Goudy). Todo sale de `ctaClassName`: el filtro elegido es
 * el dorado lleno de la tarjeta (`goldSolid`), los otros y el «Ver más» el
 * contorno dorado. Misma forma, misma letra, mismo tamaño.
 */
type Block = "sesiones" | "retiros";

export type IntroText = {
  title: string;
  subtitle: string;
  paragraphs: string[];
  align: string;
};

export function ExperienceIntro({ texts }: { texts: Record<Block, IntroText> }) {
  const t = useTranslations("Viajes");
  const filter = useExperienceFilter();
  const only = filter === "todas" ? undefined : FILTER_KEY[filter] as Block;
  const title = only ? texts[only].title : t("hero.title");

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
              className={ctaClassName(active ? "goldSolid" : "gold")}
            >
              {t(`filter.${FILTER_KEY[option]}`)}
            </button>
          );
        })}
      </div>

      {/* Debajo de los botones, el alto de un párrafo de cinco renglones
          (~130px) en tablet y escritorio, en las dos vistas (correcciones de
          la organización, 18/12, §2 y §3). En el teléfono, la mitad: ahí lo
          que importa es que las opciones y el texto se vean enseguida. Desde el
          23/12 sigue al alto de la ventana: la entrada tiene que entrar en
          una pantalla. */}
      {only ? (
        <div data-intro-full className="mx-auto mt-16 w-full max-w-narrative md:mt-[min(8rem,9svh)]">
          <IntroBlock text={texts[only]} />
        </div>
      ) : (
        <div className="mx-auto mt-16 grid max-w-5xl gap-12 md:mt-[min(8rem,9svh)] md:grid-cols-2 md:gap-16">
          {(["sesiones", "retiros"] as const).map((block) => (
            <IntroSummary
              key={block}
              text={texts[block]}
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
  text,
  more,
  onMore,
}: {
  text: IntroText;
  more: string;
  onMore: () => void;
}) {
  return (
    <div className={`flex flex-col ${alignClass(text.align)}`}>
      <h2 className="font-display text-headline-lg text-primary-container">
        {text.title}
      </h2>
      <p className="mt-1 font-display text-lead italic text-primary-fixed-dim">
        {text.subtitle}
      </p>
      <p className="mt-5 text-body-md leading-relaxed text-pretty text-primary">
        {text.paragraphs[0]}
      </p>
      {/* El `mt-auto` va en un envoltorio: en el botón competiría con las
          utilidades de `ctaClassName` (la trampa del orden de la hoja). */}
      <div className="mt-auto self-start pt-6">
        <button
          type="button"
          onClick={onMore}
          className={ctaClassName("gold")}
        >
          {more}
        </button>
      </div>
    </div>
  );
}

/** Con un filtro: el texto entero, sin el nombre (ya está en el título). */
function IntroBlock({ text }: { text: IntroText }) {
  return (
    <div>
      {/* Más grande desde el 18/12 (§4): de `lead` (20px) a 24px en el
          teléfono y 32px desde tablet. */}
      <p className="text-center font-display text-headline-md italic text-primary-fixed-dim md:text-headline-lg">
        {text.subtitle}
      </p>
      {/* Una grilla, con cada párrafo entero en su celda (Sofía, 23/12: «no
          están bien alineados»). Hasta entonces corrían en columnas de
          revista: un párrafo se partía entre dos y cada columna arrancaba a
          mitad de frase. */}
      <div
        className={`mt-8 grid gap-x-10 gap-y-6 text-body-md leading-relaxed text-pretty text-primary md:grid-cols-2 lg:grid-cols-3 ${alignClass(text.align)}`}
      >
        {text.paragraphs.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>
    </div>
  );
}
