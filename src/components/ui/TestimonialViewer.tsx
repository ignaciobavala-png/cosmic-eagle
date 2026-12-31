"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Testimonial } from "@/lib/testimonials";

/** Cada cuánto pasa al siguiente testimonio, donde el pase automático está. */
const INTERVALO_MS = 3000;

/**
 * El visor de testimonios del sitio: **uno por vez, centrado y SIN caja**, con
 * dos flechas finas como único control.
 *
 * Lo comparten los tres juegos —"Testimonios" de la home, "Nuestros Sanadores" y
 * "Nuestros Viajeros" de Experiencias— desde el pedido de Sofía del 09/09: el
 * recuadro sumaba un rectángulo más a una composición que ya tiene de sobra.
 *
 * En Experiencias esto **reemplaza al carrusel horizontal de tarjetas**. No
 * alcanzaba con sacarle el borde: ahí la caja era lo único que separaba un
 * testimonio del siguiente, y sin ella los textos quedaban pegados sin saber
 * dónde termina cada uno. Pasando de a uno el problema no existe.
 *
 * Cuatro cosas que no hay que "simplificar":
 *
 * - **El bloque tiene alto fijo aunque no haya caja.** Los testimonios miden
 *   distinto y un alto que sigue al texto haría saltar todo lo que tiene debajo
 *   en cada pase.
 * - **Por defecto NO pasa solo y NO lleva puntos** (pedido de Sofía del 11/09,
 *   primero para la home y después para las dos bandas de Experiencias): el
 *   testimonio se mueve sólo si tocan una flecha, y con los puntos fuera las
 *   flechas quedan como único control, que es lo que ella quiere que se vea.
 *   Hoy los tres juegos del sitio van así; el pase automático sigue existiendo
 *   como `auto`, y cuando está encendido se frena con el puntero encima o el
 *   foco adentro y se reinicia con cada avance manual — si alguien está
 *   leyendo, el contenido no se le va solo. Mismo criterio que `PortalsSection`.
 * - **Con `prefers-reduced-motion` no rota solo ni funde**: quedan las flechas.
 *   Un cambio de contenido cada 3s es movimiento aunque no haya transición.
 * - **Las flechas van FUERA del texto, no encima**, así no tapan nada ni
 *   necesitan un fondo propio para despegarse del testimonio.
 *
 * Un testimonio con `body` (el relato completo, 29/09: los de los sanadores
 * miden de 3.000 a 6.000 caracteres) suma "Leer testimonio completo", que lo
 * abre en un `<dialog>` nativo: foco, Esc y fondo inerte vienen del browser.
 * La cita de la tarjeta sigue siendo `quote`, con su tope de 250.
 */
export function TestimonialViewer({
  testimonials,
  className = "",
  /** Alto del bloque de texto. Se fija para que la sección no salte al pasar. */
  alturaClassName = "h-[230px] sm:h-[220px]",
  quoteClassName = "text-body-md sm:text-body-lg",
  captionClassName = "text-xs sm:text-small",
  auto = false,
  dots = false,
}: {
  testimonials: Testimonial[];
  className?: string;
  alturaClassName?: string;
  quoteClassName?: string;
  /** Tamaño del nombre de quien firma. */
  captionClassName?: string;
  /**
   * Pase automático cada 3s. **Apagado en todo el sitio** (ver arriba): sólo
   * avanzan las flechas. Queda como prop por si algún juego lo quiere.
   */
  auto?: boolean;
  /** Los puntos de abajo. Sin ellos, las flechas son el único control. */
  dots?: boolean;
}) {
  const tr = useTranslations("Testimonials");
  const reduced = useReducedMotion();
  const [activo, setActivo] = useState(0);
  const [pausado, setPausado] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);

  const total = testimonials.length;

  useEffect(() => {
    if (!auto || reduced || pausado || total < 2) return;
    const t = setTimeout(() => setActivo((i) => (i + 1) % total), INTERVALO_MS);
    return () => clearTimeout(t);
    // `activo` en las dependencias es lo que reinicia la espera cuando alguien
    // pasa de testimonio a mano.
  }, [activo, auto, pausado, reduced, total]);

  // Deslizar con el dedo pasa de testimonio, además de las flechas.
  const toque = useRef<{ x: number; y: number } | null>(null);
  function soltar(e: React.TouchEvent) {
    const inicio = toque.current;
    toque.current = null;
    if (!inicio || total < 2) return;
    const dx = e.changedTouches[0].clientX - inicio.x;
    const dy = e.changedTouches[0].clientY - inicio.y;
    // Un gesto más vertical que horizontal es scroll de la página.
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    setActivo((i) => (i + (dx < 0 ? 1 : -1) + total) % total);
  }

  if (total === 0) return null;

  const t = testimonials[Math.min(activo, total - 1)];
  const lang = t.lang === "es" ? "es" : undefined;

  return (
    <div
      className={`mx-auto flex max-w-[760px] flex-col items-center ${className}`}
      onPointerEnter={() => setPausado(true)}
      onPointerLeave={() => setPausado(false)}
      // El foco cae en las flechas y los puntos, no en el contenedor: va la
      // variante que captura el foco de los hijos.
      onFocusCapture={() => setPausado(true)}
      onBlurCapture={() => setPausado(false)}
    >
      <div className="flex w-full items-center gap-1 sm:gap-4">
        {total > 1 && (
          <Flecha
            hacia="anterior"
            onClick={() => setActivo((i) => (i - 1 + total) % total)}
          />
        )}

        <div
          className={`flex min-w-0 flex-1 items-center justify-center overflow-hidden px-1 py-8 sm:px-6 ${alturaClassName}`}
          aria-live="polite"
          onTouchStart={(e) => {
            toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }}
          onTouchEnd={soltar}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.figure
              key={t.id}
              lang={lang}
              // Sólo opacidad, sin `y` (correcciones de la organización,
              // 18/12, §6): en el iPad, Safari dejaba pintado un resto del
              // testimonio que entraba 12px más abajo y «Leer testimonio
              // completo» se veía dos veces, uno encima del otro.
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: reduced ? 1 : 0 }}
              transition={{ duration: reduced ? 0 : 0.45 }}
              className="w-full"
            >
              <blockquote
                className={`line-clamp-6 italic leading-relaxed text-primary sm:line-clamp-5 ${quoteClassName}`}
              >
                &ldquo;{t.quote}&rdquo;
              </blockquote>
              <figcaption className={`mt-4 font-bold tracking-normal text-primary-container ${captionClassName}`}>
                {t.author_name.split(" ")[0]}
                {t.author_location && ` — ${t.author_location}`}
              </figcaption>
              {t.body && (
                <button
                  type="button"
                  onClick={() => dialogo.current?.showModal()}
                  className="mt-4 text-xs tracking-normal text-primary/75 underline decoration-primary/30 underline-offset-4 transition-colors duration-300 hover:text-primary hover:decoration-primary/70 sm:text-small"
                >
                  {tr("readMore")}
                </button>
              )}
            </motion.figure>
          </AnimatePresence>
        </div>

        {total > 1 && (
          <Flecha
            hacia="siguiente"
            onClick={() => setActivo((i) => (i + 1) % total)}
          />
        )}
      </div>

      {t.body && (
        <dialog
          ref={dialogo}
          lang={lang}
          aria-label={t.author_name}
          // Click en el fondo (fuera de la caja) cierra, como el resto de los
          // modales del sitio.
          onClick={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.close();
          }}
          className="m-auto max-h-[85svh] w-[calc(100%-2rem)] max-w-[680px] overflow-y-auto rounded-[1.625rem] bg-[linear-gradient(150deg,#0079b3_0%,#0a1a6e_45%,#05125a_100%)] p-0 text-left shadow-[0_30px_80px_rgba(0,0,0,0.45)] backdrop:bg-black/50"
        >
          <div className="relative px-6 pb-10 pt-14 sm:px-10">
            <button
              type="button"
              onClick={() => dialogo.current?.close()}
              aria-label={tr("close")}
              className="absolute right-5 top-5 p-2 text-primary-container/70 transition-colors hover:text-primary-container"
            >
              <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            </button>
            <p className="font-display text-headline-md leading-tight text-primary-container sm:text-headline-lg">
              {t.author_name}
            </p>
            {t.author_location && (
              <p className="mt-1 text-small text-primary/70">{t.author_location}</p>
            )}
            <div className="mt-6 space-y-4 text-body-md leading-relaxed text-primary sm:text-body-md">
              {t.body
                .split(/\n+/)
                .filter((p) => p.trim())
                .map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
            </div>
          </div>
        </dialog>
      )}

      {dots && total > 1 && (
        <div className="mt-5 flex items-center justify-center gap-2">
          {testimonials.map((otro, i) => (
            <button
              key={otro.id}
              type="button"
              onClick={() => setActivo(i)}
              aria-label={tr("view", { name: otro.author_name })}
              aria-current={i === activo}
              className={`h-1.5 w-1.5 rounded-full transition-[background-color,transform] duration-200 ${
                i === activo
                  ? "scale-125 bg-primary-container"
                  : "bg-white/25 hover:bg-white/60"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Las dos flechas para pasar a mano. Trazo de 1px y dorado apagado: son un
 * gesto, no un control de reproductor.
 *
 * El área que se puede tocar es de 44px aunque el dibujo mida 20 — el mínimo
 * cómodo con el dedo —, y con `p-3` se consigue sin engordar la línea.
 * `shrink-0` porque el testimonio de al lado es `flex-1`: sin eso, un texto
 * largo le come el ancho a la flecha y la deforma.
 */
function Flecha({
  hacia,
  onClick,
}: {
  hacia: "anterior" | "siguiente";
  onClick: () => void;
}) {
  const t = useTranslations("Testimonials");
  const Icono = hacia === "anterior" ? ChevronLeft : ChevronRight;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={hacia === "anterior" ? t("prev") : t("next")}
      className="shrink-0 p-3 text-primary-container/45 transition-colors duration-300 hover:text-primary-container focus-visible:text-primary-container"
    >
      <Icono className="h-5 w-5" strokeWidth={1} aria-hidden="true" />
    </button>
  );
}
