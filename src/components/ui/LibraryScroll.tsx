"use client";

import { useLayoutEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";

/**
 * **Con un tema elegido, la página abre ya en la biblioteca** (la organización,
 * 20/12 y 23/12: «queda el hero de Contenidos, debería ya estar en esa sección
 * sin obligar a bajar»). Vale al llegar desde el navbar, desde otra página o
 * con el link compartido, y al cambiar de tema. Sin tema, una visita común
 * arranca en la portada.
 *
 * Va FUERA del `Suspense` de los textos: la sección ya existe con su alto, así
 * que no hay que esperar a la base para ubicarse. El salto es seco y no suave:
 * con `smooth` se veía la portada pasar. El `rAF` lo deja después del scroll al
 * principio que hace Next al navegar, y antes de que se pinte.
 */
export function LibraryScroll({ target }: { target: string }) {
  const topic = useSearchParams().get("categoria");
  // `undefined` = primera carga. Se anota al saltar de verdad, no al
  // programarlo: el doble efecto de StrictMode cancela el primer `rAF`.
  const done = useRef<string | null | undefined>(undefined);

  useLayoutEffect(() => {
    if (done.current === undefined && !topic) {
      done.current = null;
      return;
    }
    if (done.current === topic) return;
    const frame = requestAnimationFrame(() => {
      done.current = topic;
      document
        .getElementById(target)
        ?.scrollIntoView({ behavior: "instant", block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [topic, target]);

  return null;
}
