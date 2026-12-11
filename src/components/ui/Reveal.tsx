/**
 * Ex motor de scroll reveal del sitio. **Desde el 11/12 no anima nada.**
 *
 * La organización pidió sacar todas las animaciones de texto ("todos los
 * textos fijos y cargando de una; lo único con movimiento van a ser los
 * videos"), por problemas de diagramación y de carga: en mobile la pantalla
 * quedaba vacía a mitad de scroll esperando que el bloque entrara.
 *
 * Los tres componentes se quedan con la misma firma para no tocar las ~40
 * llamadas del sitio, pero ahora pintan el contenido tal cual, visible desde
 * el HTML del servidor. Ya no son client components: una sección envuelta en
 * `Reveal` vuelve a ser puro Server Component, sin JS ni observador.
 *
 * Los parámetros de movimiento (`amount`, `once`, `y`, `duration`, `delay`,
 * `stagger`, `scaleFrom`) se aceptan y se ignoran. El motor anterior, con el
 * resguardo de carga y la trampa de `prefers-reduced-motion`, está en el
 * historial de git (`Reveal.tsx` antes del 11/12) y en `docs/BITACORA.md`.
 */

type Motion = {
  amount?: number;
  once?: boolean;
  y?: number;
  duration?: number;
  delay?: number;
  stagger?: number;
  scaleFrom?: number;
};

export function Reveal({
  children,
  className,
  id,
  as = "div",
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
  as?: "div" | "section";
} & Motion) {
  const Tag = as;
  return (
    <Tag id={id} className={className || undefined}>
      {children}
    </Tag>
  );
}

export function RevealItem({
  children,
  className,
  as = "div",
  id,
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "span";
  id?: string;
} & Motion) {
  const Tag = as;
  return (
    <Tag id={id} className={className || undefined}>
      {children}
    </Tag>
  );
}

/** El filete decorativo debajo de los títulos, ya dibujado. */
export function RevealLine({
  className = "",
}: {
  className?: string;
  duration?: number;
  delay?: number;
  axis?: "x" | "y";
}) {
  return <div aria-hidden="true" className={className} />;
}
