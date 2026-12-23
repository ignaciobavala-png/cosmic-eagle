/**
 * Marca de agua a los dos costados de una pantalla: un símbolo del manual, tono
 * sobre tono, cortado por el borde. La sección que lo usa lleva `relative
 * overflow-hidden` y su contenido `relative z-10`.
 *
 * **Sólo desde `md`.** En mobile la columna ocupa el ancho completo y el cuerpo
 * va directo sobre el dorado: cualquier marca de agua queda atrás del texto y
 * le come legibilidad.
 *
 * Los tamaños están calculados para NO entrar en la columna: con `max-w-3xl`
 * (768px) en una pantalla de 1440 quedan 336px libres de cada lado.
 */
export function SideSymbols({ src }: { src: string }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0 hidden md:block"
    >
      {["-left-20 lg:-left-10", "-right-20 lg:-right-10"].map((side) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={side}
          src={src}
          alt=""
          className={`absolute top-1/2 w-[300px] -translate-y-1/2 opacity-[0.12] lg:w-[340px] ${side}`}
        />
      ))}
    </div>
  );
}
