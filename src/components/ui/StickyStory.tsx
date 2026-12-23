import { alignClass } from "@/lib/text-align";

/**
 * "Quiénes somos" de /nosotros: los párrafos del relato sobre el degradé
 * azul, **fijos y visibles desde que carga**.
 *
 * Hasta el 11/12 era un bloque de 280vh con el texto pegado a la pantalla y
 * un párrafo que se encendía por tramo de scroll. La organización pidió sacar
 * toda animación de texto del sitio (sólo se mueven los videos), así que
 * queda la versión que antes era sólo para `prefers-reduced-motion`. El
 * nombre se conserva para no tocar la página; el motor anterior está en el
 * historial de git.
 *
 * Ocupa una pantalla exacta (la ventana menos el navbar) desde el 23/12, con el
 * texto centrado en ese alto; si no entra, crece y no recorta. La alineación la
 * elige la organización en /admin/multimedia.
 */
export function StickyStory({
  paragraphs,
  align = "left",
  id,
}: {
  paragraphs: readonly string[];
  align?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className="flex min-h-[calc(100svh-var(--navbar-h))] w-full flex-col items-center justify-center bg-[linear-gradient(180deg,#05125a_0%,#0079b3_100%)] px-margin-mobile py-16 md:px-margin-desktop md:py-24"
    >
      <div
        className={`mx-auto w-full max-w-3xl space-y-6 text-body-md text-primary md:text-body-lg ${alignClass(align)}`}
      >
        {paragraphs.map((p, i) => (
          <p key={i} className="whitespace-pre-line">
            {p}
          </p>
        ))}
      </div>
    </section>
  );
}
