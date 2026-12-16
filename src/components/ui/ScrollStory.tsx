"use client";

import { Link } from "@/i18n/navigation";
import { CTA_TONES } from "./CtaLink";
import { useMemo } from "react";
import { useSignedIn } from "@/lib/use-signed-in";
import { useGateModal } from "@/lib/use-gate-modal";
import { COLLAPSIBLE_TOGGLE } from "./Collapsible";

type Cta = { label: string; href: string };

/**
 * Una frase resaltada. `text` es como aparece DENTRO del parrafo, literal.
 * No lleva `capitalize`: la regla de CSS pondria "Dimension Del Alma", con el
 * articulo en mayuscula. La caja la decide la clienta al escribir el parrafo.
 */
export type StoryKeyword = { text: string };

/**
 * El relato de la home: los tres párrafos con las frases clave resaltadas en
 * oro, y el botón abajo.
 *
 * **Fijo desde el 16/12** (pedido de la organización: el relato «que va
 * marcando las palabras» no va más animado). Hasta entonces era un tramo de
 * scroll de 350vh con el texto pegado en pantalla en tres momentos —párrafos,
 * sólo las frases clave, las frases viajando al centro— y el botón entrando al
 * final. Ese motor (medición en vivo de offsets, `useSectionProgress`,
 * `TravellingKeyword`) está en git: el último commit que lo tiene es `94d0088`.
 *
 * Lo que se dibuja ahora es lo que antes salía con `prefers-reduced-motion`.
 * De paso se va el error de hidratación que arrastraba la home (el árbol
 * cambiaba según `useReducedMotion`, que en el servidor siempre da `false`).
 *
 * Sigue siendo client component sólo por el botón (`StoryCta`: sesión y aviso
 * de cuenta).
 */
export function ScrollStory({
  paragraphs,
  keywords,
  cta,
  id,
}: {
  paragraphs: readonly string[];
  keywords: readonly StoryKeyword[];
  cta: Cta;
  id?: string;
}) {
  const story = useMemo(() => splitStory(paragraphs, keywords), [paragraphs, keywords]);

  return (
    <section
      id={id}
      className="w-full bg-[linear-gradient(to_bottom,#011360_0%,#020c41_100%)] px-margin-mobile py-24 md:px-margin-desktop"
    >
      <div className="mx-auto max-w-[820px]">
        {story.map((pieces, i) => (
          <p key={i} className={PARAGRAPH_CLASS}>
            {pieces.map((piece, j) =>
              piece.keyword ? (
                <span key={j} className={KEYWORD_CLASS}>
                  {piece.text}
                </span>
              ) : (
                <span key={j}>{piece.text}</span>
              )
            )}
          </p>
        ))}
        <div className="pt-14 text-center">
          <StoryCta {...cta} />
        </div>
      </div>
    </section>
  );
}

/**
 * El cuerpo sigue al ancho, con el mismo tope de antes (1.375rem). Hasta el
 * 16/12 también seguía al alto (`min(1.9vw, 3.1vh)`) porque el relato vivía en
 * un sticky de `100svh` que recortaba; fijo, el texto scrollea como cualquier
 * párrafo y achicarlo en pantallas bajas ya no tiene motivo.
 */
const PARAGRAPH_CLASS =
  "mb-[22px] text-[clamp(1rem,1.9vw,1.375rem)] leading-relaxed text-primary";
/**
 * La frase resaltada DENTRO del parrafo.
 *
 * Va en la **serif**: Sofia comparo los dos tratamientos y eligio ese (15/09).
 *
 * **El `text-[1.18em]` no es decorativo y no se saca.** Sorts Mill Goudy tiene
 * la altura de x un 18% mas baja que Montserrat (medido: 45 contra 53 a 100px
 * de cuerpo), asi que a igual `font-size` la frase se ve mas chica que el
 * renglon en el que vive, como si estuviera en otro cuerpo. Ese es exactamente
 * el bug que hizo que el 09/09 se le sacara la serif — la solucion de entonces
 * fue volver a Montserrat, la de ahora es compensar el cuerpo. El factor iguala
 * las MINUSCULAS, que es lo que se ve: las cuatro frases son todas minusculas.
 *
 * Va en `em` y no en px para que siga al `clamp` del parrafo, que depende del
 * ancho Y del alto de la pantalla.
 *
 * El `font-semibold` renderiza como regular: la serif solo existe en peso 400 y
 * `globals.css` corta el faux bold con `font-synthesis-weight`.
 *
 */
const KEYWORD_CLASS =
  "font-display text-[1.18em] font-semibold text-primary-container";

/**
 * Un `href` que arranca con `#` sale como `<a>` y no como `Link`, y encima se
 * maneja a mano. Dos motivos, los dos medidos en Chrome:
 *
 * - El `Link` de Next resuelve el salto con `pushState`, que **no dispara
 *   `hashchange`**, así que el `openOnHash` del `Collapsible` de destino no se
 *   entera y el panel queda cerrado.
 * - El ancla nativa sí cambia el hash, pero **no scrollea**: el botón vive
 *   dentro del sticky del relato y desde ahí el salto al fragmento no se
 *   aplica. Medido: el hash cambiaba y `scrollY` se quedaba igual.
 *
 * Por eso se hace explícito: se fija el hash (que dispara el evento y abre el
 * panel) y se scrollea con `scrollIntoView`, que respeta el `scroll-padding-top`
 * con el que el sitio compensa el navbar.
 *
 * Dos detalles medidos que no hay que "limpiar":
 *
 * - **El scroll va un frame después.** En el mismo tick, la navegación al
 *   fragmento que provoca fijar el hash le pisa el scroll y queda a mitad de
 *   camino (3538 en vez de 5316).
 * - **`behavior: "instant"`, no `smooth`.** El scroll suave disparado desde un
 *   click de mouse se cancela solo y la página no se mueve — con el teclado, o
 *   llamándolo 300ms después, el mismo código sí llega. Un salto seco además es
 *   lo que hace un ancla nativa, que es lo que este botón imita.
 *
 * Si el destino no existe no se toca nada y decide el browser. Para cualquier
 * otra ruta sigue siendo `Link`.
 */
function StoryCta({ label, href }: Cta) {
  // EL boton del sistema, el mismo de `CtaLink` (estandarizacion del 15/09).
  // Aca las clases van copiadas y no el componente porque esto no navega:
  // intercepta el click para abrir la cartelera, que esta 400vh mas abajo
  // en la misma pagina (ver el comentario de arriba).
  // Se escapo de la primera pasada justamente por no ser un `CtaLink`.
  //
  // Pedido de Sofia (24/09): sin sesion, "Explorar experiencias" lleva a
  // login en vez de a /viajes. Solo aplica a un `href` real (no a los "#"
  // que abren la cartelera in-page, que no son navegacion a Experiencias).
  const signedIn = useSignedIn();
  const { openGate, gateModal } = useGateModal();
  // Sin sesión ya no se manda a /cuenta sin decir nada: se abre el aviso que
  // explica que hace falta una cuenta (04/11, pedido de la organización).
  const guestLocked = !href.startsWith("#") && signedIn === false;
  const className =
    `inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] px-10 py-4 font-display text-small uppercase tracking-[0.071em] transition-[color,background-color,border-color,box-shadow,transform] duration-[250ms] hover:scale-[1.04] ${CTA_TONES.gold}`;
  // Sin flecha adentro: la regla de Julia del 08/09 es que ningun boton la
  // lleve, solo su texto.
  const content = <>{label}</>;

  return href.startsWith("#") ? (
    <a
      href={href}
      className={className}
      onClick={(event) => {
        const target = document.getElementById(href.slice(1));
        if (!target) return;
        event.preventDefault();

        // Si hay un panel escuchando (la cartelera), el que decide es el:
        // alterna entre abierto y cerrado y hace el salto cuando corresponde.
        // Se entera de que lo atendieron porque el evento vuelve cancelado.
        const toggle = new CustomEvent(COLLAPSIBLE_TOGGLE, {
          detail: href.slice(1),
          cancelable: true,
        });
        const handled = !window.dispatchEvent(toggle);
        if (handled) return;

        window.location.hash = href;
        requestAnimationFrame(() =>
          target.scrollIntoView({ behavior: "instant", block: "start" })
        );
      }}
    >
      {content}
    </a>
  ) : guestLocked ? (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => openGate(href)}
        className={className}
      >
        {content}
      </button>
      {gateModal}
    </>
  ) : (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}

type Piece =
  | { keyword: true; text: string; index: number }
  | { keyword: false; text: string };

/**
 * Parte los párrafos en texto común y frases clave. Sólo se marca la
 * **primera** aparición de cada frase: "conciencia" vuelve a aparecer más
 * adelante y ahí es texto común.
 */
function splitStory(paragraphs: readonly string[], keywords: readonly StoryKeyword[]) {
  // Las frases largas primero: si "conciencia" se probara antes que una frase
  // que la contenga, la alternancia cortaria por la corta.
  const ordered = [...keywords].map((k) => k.text).sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`(${ordered.map(escapeRegExp).join("|")})`, "gi");
  const seen = new Set<string>();

  return paragraphs.map((paragraph) => {
    const pieces: Piece[] = [];

    for (const part of paragraph.split(pattern)) {
      if (!part) continue;

      const key = part.toLowerCase();
      const isKeyword =
        keywords.some((k) => k.text.toLowerCase() === key) && !seen.has(key);

      if (isKeyword) {
        seen.add(key);
        pieces.push({
          keyword: true,
          text: part,
          index: keywords.findIndex((k) => k.text.toLowerCase() === key),
        });
        continue;
      }

      const last = pieces[pieces.length - 1];
      if (last && !last.keyword) last.text += part;
      else pieces.push({ keyword: false, text: part });
    }

    return pieces;
  });
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
