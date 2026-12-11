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
 */
export function StickyStory({
  paragraphs,
  id,
}: {
  paragraphs: readonly React.ReactNode[];
  id?: string;
}) {
  return (
    <section
      id={id}
      className="w-full bg-[linear-gradient(180deg,#05125a_0%,#0079b3_100%)] px-margin-mobile py-16 md:px-margin-desktop md:py-24"
    >
      <div className="mx-auto max-w-3xl space-y-6 text-body-md text-primary md:text-body-lg">
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </section>
  );
}
