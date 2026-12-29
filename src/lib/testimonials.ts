import { createPublicClient } from "./supabase/public";
import type { Database } from "./supabase/types";

/**
 * Tope de largo del testimonio. Sale del diseño: la tarjeta del carrusel de la
 * home tiene alto fijo y un texto más largo se recorta (corrección del 03/09 de
 * Julia). Lo comparten el formulario del panel y su server action.
 */
export const TESTIMONIAL_MAX_CHARS = 250;

export type TestimonialPlacement =
  Database["public"]["Enums"]["testimonial_placement"];

export type Testimonial = {
  id: string;
  quote: string;
  author_name: string;
  author_location: string | null;
  /** El relato completo, si lo hay: se abre con "Leer testimonio completo". */
  body: string | null;
  /**
   * El idioma en que viene el texto. Es `es` en `/en` cuando falta la
   * traducción: el bloque lleva `lang="es"` para los lectores de pantalla.
   */
  lang: "es" | "en";
};

/**
 * Las secciones de la tabla `testimonials`. Desde el 29/12 **sólo `sesiones`
 * se muestra** (la banda de Experiencias): la home dejó de tener testimonios y
 * `viajes` no se usa. Esas dos quedan como **archivo**: la organización quiere
 * guardar esos textos por si los vuelve a necesitar, no borrarlos.
 *
 * Los testimonios de la biblioteca (Contenidos → Testimonios) NO están acá:
 * son artículos de la categoría `testimonios`.
 */
export const TESTIMONIAL_PLACEMENTS = [
  {
    value: "sesiones",
    label: "Experiencias — “Nuestros Sanadores”",
    where: "La banda de testimonios de Experiencias, debajo de la cartelera.",
    visible: true,
  },
  {
    value: "home",
    label: "Archivo — los que estaban en Inicio",
    where: "Guardados. Hoy no se muestran en el sitio.",
    visible: false,
  },
  {
    value: "viajes",
    label: "Archivo — los de Viajes",
    where: "Guardados. Hoy no se muestran en el sitio.",
    visible: false,
  },
] as const satisfies readonly {
  value: TestimonialPlacement;
  label: string;
  where: string;
  visible: boolean;
}[];

export function isTestimonialPlacement(
  value: unknown
): value is TestimonialPlacement {
  return TESTIMONIAL_PLACEMENTS.some((p) => p.value === value);
}

export function testimonialPlacementLabel(value: TestimonialPlacement) {
  return TESTIMONIAL_PLACEMENTS.find((p) => p.value === value)!.label;
}

/**
 * Testimonios publicados de una sección, en el orden que fijó la clienta.
 *
 * Lee con el cliente **sin cookies** a proposito: son datos publicos y asi la
 * home puede seguir siendo estatica con ISR (ver src/lib/supabase/public.ts).
 *
 * Los despublicados no llegan: los filtra la policy, no esta funcion.
 */
export async function getTestimonials(
  placement: TestimonialPlacement,
  locale: string
): Promise<Testimonial[]> {
  const { data } = await createPublicClient()
    .from("testimonials")
    .select(
      "id, quote, quote_en, author_name, author_location, author_location_en, body, body_en"
    )
    .eq("placement", placement)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  // En inglés se usa la traducción sólo si está la cita: cita en inglés con
  // relato en castellano sería un testimonio en dos idiomas. Sin cita en
  // inglés, cae entero al castellano (docs/I18N.md §6).
  return (data ?? []).map((t) => {
    const en = locale === "en" && !!t.quote_en?.trim();
    return {
      id: t.id,
      author_name: t.author_name,
      quote: en ? t.quote_en! : t.quote,
      author_location: en ? (t.author_location_en ?? t.author_location) : t.author_location,
      body: en ? (t.body_en ?? null) : t.body,
      lang: en ? "en" : "es",
    };
  });
}
