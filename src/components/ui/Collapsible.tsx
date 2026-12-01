"use client";

import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CTA_TONES } from "./CtaLink";

/**
 * Evento con el que un disparador de otra parte de la pagina abre o CIERRA un
 * panel. El `detail` es el `openOnHash` del panel al que va dirigido.
 *
 * Es cancelable a proposito: el panel que lo atiende llama a `preventDefault()`,
 * asi el disparador sabe que alguien lo escucho y no tiene que hacer el salto
 * por su cuenta. Si no hay ningun panel montado, el evento vuelve sin cancelar
 * y el disparador se comporta como el ancla que es.
 */
export const COLLAPSIBLE_TOGGLE = "cosmic:collapsible-toggle";


/**
 * Botón que despliega un panel debajo, del rediseño de /viajes (`.exp-cta-btn`
 * + `.exp-cartelera-wrap`): el calendario de cada tipo de experiencia no se ve
 * hasta que se lo pide.
 *
 * El contenido se renderiza SIEMPRE en el HTML, aunque esté colapsado: son las
 * tarjetas de los viajes, y si sólo existieran al abrir el panel no estarían en
 * la página para Google ni para un lector de pantalla. Lo que se anima es la
 * altura del contenedor.
 *
 * Los hijos llegan como `children` desde un Server Component, así que las
 * tarjetas siguen armándose en el servidor con los datos de Supabase: el
 * `"use client"` queda acotado a este envoltorio (mismo patrón que `Reveal`).
 *
 * `openOnHash` lo deja abrirse desde otra parte de la página sin compartir
 * estado: el disparador es un `<a href="#lo-que-sea">` común, así que el salto
 * lo hace el browser (y sigue funcionando sin JS) y acá sólo se despliega el
 * panel. Es lo que usa el botón "Explorar experiencias" del relato de la home.
 *
 * **`tone` no es decoración**: el botón nació en `/viajes`, dentro de una
 * `CreamSection`, y por eso su texto es el azul `#05125a`. En la home el mismo
 * botón cae sobre el azul `#020c41` de la sección del calendario, donde ese
 * texto es invisible — azul sobre azul. Cualquier uso nuevo sobre fondo oscuro
 * tiene que pasar `tone="dark"`.
 */
export function Collapsible({
  label = null,
  children,
  defaultOpen = false,
  openOnHash,
  tone = "light",
}: {
  /**
   * El texto del boton. `null` deja el panel SIN boton propio: es lo que hace
   * la cartelera de la home, cuyo disparador es el "Explorar experiencias" del
   * relato —400vh mas arriba, dentro del sticky— y que por eso se abre solo por
   * `openOnHash`.
   */
  label?: string | null;
  children: React.ReactNode;
  defaultOpen?: boolean;
  /** Se abre solo cuando la URL apunta a este id (sin `#`). */
  openOnHash?: string;
  /** `light` = sobre crema (/viajes). `dark` = sobre el azul de la home. */
  tone?: "light" | "dark";
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!openOnHash) return;
    const sync = () => {
      if (window.location.hash === `#${openOnHash}`) setOpen(true);
    };
    sync();

    // El disparador de afuera ALTERNA, no abre: si el panel ya esta abierto y
    // se vuelve a tocar el boton, se cierra (correccion del 03/09 de Julia).
    // Por eso no alcanza con el `hashchange` de arriba — el hash ya apunta aca
    // y no vuelve a cambiar.
    const toggle = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== openOnHash) return;
      event.preventDefault();
      setOpen(!open);
      // El salto solo tiene sentido al abrir: al cerrar, saltar al panel que
      // acaba de desaparecer deja la pagina en cualquier lado.
      if (!open) {
        requestAnimationFrame(() =>
          document
            .getElementById(openOnHash)
            ?.scrollIntoView({ behavior: "instant", block: "start" })
        );
      }
    };

    window.addEventListener("hashchange", sync);
    window.addEventListener(COLLAPSIBLE_TOGGLE, toggle);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener(COLLAPSIBLE_TOGGLE, toggle);
    };
  }, [openOnHash, open]);

  /* El MISMO boton que `CtaLink` (estandarizacion del 15/09): contorno sin
     relleno y hover suave. Antes el hover invertia el boton entero a relleno
     solido, que al lado del nuevo se leia como otro boton. Aca es un
     `<button>` y no un link porque abre un panel, no navega — de ahi que
     comparta las clases en vez de usar el componente.
     Ojo con los nombres de `tone`: aca "light" significa "sobre fondo claro",
     que es el `dark` de `CtaLink` (el tono del TEXTO). */
  const toneClasses = CTA_TONES[tone === "dark" ? "gold" : "dark"];

  return (
    <div className="w-full">
      {label !== null && (
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className={`inline-flex items-center rounded-full border-[1.5px] px-7 py-3 font-display text-label-sm uppercase tracking-[0.038em] transition-[color,background-color,border-color,box-shadow,transform] duration-[250ms] hover:scale-[1.04] ${toneClasses}`}
      >
        {label}
      </button>
      )}

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            key="panel"
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduced ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className={label === null ? "" : "pt-11"}>{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
