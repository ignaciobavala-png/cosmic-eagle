import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { MediaStatement } from "@/components/ui/MediaStatement";
import { CreamSection, GOLD } from "@/components/ui/CreamSection";
import { ExperienceFilter } from "@/components/ui/ExperienceFilter";
import { ExperienceGate } from "@/components/ui/ExperienceGate";
import { ExperienceIntro } from "@/components/ui/ExperienceIntro";
import { TestimonialsBand } from "@/components/ui/TestimonialsBand";
import { createClient } from "@/lib/supabase/server";
import { todayUTC } from "@/lib/trip-dates";
import { effectiveTripStatus } from "@/lib/trip-status";
import type { TripCardData } from "@/components/ui/TripCard";
import { localizeRow } from "@/lib/localized";
import { parseParagraphs } from "@/lib/highlight";
import { getSiteContent } from "@/lib/site-content";
import { getTestimonials } from "@/lib/testimonials";
import { getTranslations, setRequestLocale } from "next-intl/server";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/viajes">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Viajes");

  return {
    title: t("meta.title"),
    description: t("meta.description"),
  };
}

/**
 * /viajes según el rediseño de Julia (`EXPERIENCIAS.html`, ver
 * docs/REDISENO_JULIA_HTML.md §3) y el feedback de la organización del 23/09
 * (docs/entregas/2026-09-23-feedback-org/CEJ_Correcciones_Experiencias_Final.docx).
 *
 * **Sin "Salud y Seguridad" desde el 17/09.** La sección cerraba la página con
 * las contraindicaciones y el pedido de revisar la información de salud antes
 * de postular. Sofía la sacó: todavía no se registró nadie, así que esta página
 * es promoción —mostrar qué son las Sesiones y qué son los Retiros— y la
 * prevención entra recién en el embudo, donde ya vive (el formulario de salud
 * de la etapa 2 y el consentimiento). El texto es de ella y no se borra: está
 * guardado en `docs/COPY_HUERFANO.md` para cuando se decida dónde va.
 *
 * **Dejó de ser dos bloques narrativos con acordeón.** El documento §4 pide
 * todas las experiencias disponibles inmediatamente después de la intro, con
 * filtros simples TODAS · SESIONES · RETIROS y la cartelera siempre abierta. El
 * listado vive en `ExperienceFilter` (client, filtrado en memoria sobre los
 * `trips` que trae este Server Component); los dos `Collapsible` de "Ver fechas
 * disponibles" salieron de la página, pero el componente sigue en
 * `src/components/ui/` porque `ScrollStory` lo usa en la home.
 *
 * **Sin el banner de frase del medio.** El texto "El viaje cósmico es, en última
 * instancia, un viaje hacia adentro..." no está en la estructura final del
 * documento (§7) y se solapaba con la frase de cierre; se guardó en
 * `docs/COPY_HUERFANO.md`. El cierre con imagen + frase que sí pide el
 * documento ya había entrado en `9fecff7`.
 *
 * Sigue filtrando `draft` en la consulta: la policy `trips_select_public` deja
 * leer todos los trips a `anon`, incluidos los borradores.
 *
 * **`?tipo=`** es el filtro (lo leen `ExperienceIntro` y `ExperienceFilter` con
 * `useSearchParams`, mismo criterio
 * que `?categoria=` en `/contenidos`): es lo que necesitan los hijos
 * "Sesiones"/"Viajes" del desplegable de `Header`, que hasta el rediseño del
 * 24/09 apuntaban a los anchors `#sesiones`/`#viajes` que esta página ya no
 * tiene (ahora es una sola cartelera con filtro de estado, no dos bloques).
 */
export default async function ViajesPage({
  params,
}: PageProps<"/[locale]/viajes">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Viajes");
  const content = await getSiteContent(locale);
  const intro = (block: "sesiones" | "retiros") => ({
    title: content(`viajes.${block}.title`),
    subtitle: content(`viajes.${block}.subtitle`),
    paragraphs: parseParagraphs(content(`viajes.${block}.body`)),
    align: content(`viajes.${block}.align`),
  });

  const supabase = await createClient();
  // **Las que ya pasaron también se muestran** (pedido de la organización,
  // 02/12): que las nuevas no queden solas en la cartelera. Van después de las
  // vigentes, de la más reciente a la más vieja, y `ExperienceFilter` las
  // apaga (portada en blanco y negro, tarjeta atenuada) en vez de rotularlas.
  // "Ya pasó" es `effectiveTripStatus` — el mismo criterio que la píldora de
  // Finalizado —, no un `end_date` crudo: una Sesión termina el día que se
  // hace. Los borradores se siguen filtrando acá (la policy los deja leer a
  // `anon`). La página es dinámica, así que el "hoy" es el de la visita.
  const { data } = await supabase
    .from("trips")
    .select(
      "id, title, title_en, description, description_en, location, start_date, end_date, status, image_url, type"
    )
    .in("status", ["open", "closed", "completed"])
    .order("start_date", { ascending: true });

  const today = todayUTC();
  const all: TripCardData[] = (data ?? []).map((trip) =>
    localizeRow(trip, locale, ["title", "description"])
  );
  const isPast = (trip: TripCardData) =>
    effectiveTripStatus({ ...trip, status: trip.status ?? "open" }, today) ===
    "completed";
  const trips = [
    ...all.filter((trip) => !isPast(trip)),
    ...all.filter(isPast).reverse(),
  ];

  // Después del listado va una sola banda de testimonios: el documento §5 pide
  // "solamente una selección breve". Desde el 29/09 es la de "Nuestros
  // Sanadores" (placement `sesiones`), con los relatos que mandó Sofía; el
  // juego de "viajes" repetía el de la home y quedó sin mostrarse.
  const testimonios = await getTestimonials("sesiones", locale);

  return (
    <>
      <Header />
      <main className="pt-[var(--navbar-h)]">
        {/* Entrada corta (correcciones de la organización del 03/10, §2.2 de
            `docs/entregas/2026-10-03-correcciones-mobile/`): al entrar tienen
            que verse de inmediato el título, el párrafo y enseguida las
            opciones. Se fueron el hero a pantalla completa y la imagen detrás
            del párrafo, que en el teléfono dejaban el texto flotando en medio
            de una pantalla casi vacía. Los slots `viajes.hero.*` y
            `viajes.about.*` ya no están en el registro (las filas quedan en la base) y
            sin uso. El texto va alineado a la izquierda dentro de una caja
            centrada: justificado abría huecos entre palabras en mobile. */}
        <section
          id="experiencias"
          // Una pantalla exacta y el azul pleno del navbar (Sofía, 23/12). Si
          // el texto no entra —en el teléfono— crece y no recorta.
          //
          // Con Sesiones o Retiros elegido (texto entero) lleva aire extra
          // abajo. Va en la sección y no en el bloque centrado de adentro: ahí
          // subiría el contenido y achicaría el aire de arriba.
          className="w-full bg-[#05125a] px-gutter has-data-intro-full:pb-16 md:has-data-intro-full:pb-24"
        >
          <div className="mx-auto flex min-h-[calc(100svh-var(--navbar-h))] w-full max-w-narrative flex-col justify-center py-12">
          {/* Título, selector y descripción van juntos y siguen al filtro
              (pedidos del 02/12): ver `ExperienceIntro`. */}
            <ExperienceIntro
              texts={{ sesiones: intro("sesiones"), retiros: intro("retiros") }}
            />
          </div>
        </section>

        {/* La cartelera es la sección principal (documento §4): va pegada a la
            intro, siempre abierta y con las fechas al frente. El `reveal` de
            sección NO se usa acá a propósito: el listado lo decide la clienta
            —publica las experiencias que quiera— y una sección más alta que
            ~4,5 pantallas nunca alcanzaría el umbral de 0.22 del resto del
            sitio, así que quedaría invisible para siempre. La banda de
            testimonios trae su propio reveal, que mide bien porque tiene alto
            fijo.

            `flushBottom` se mantiene: el último hijo es la banda azul de
            testimonios, que va a sangre; sin el quedaría una franja dorada
            colgando debajo. */}
        <CreamSection
          id="cartelera"
          full={false}
          flushBottom
          background={GOLD}
        >
          <ExperienceGate>
            <ExperienceFilter trips={trips} />
          </ExperienceGate>

          <TestimonialsBand
            title={t("testimonials.title")}
            testimonials={testimonios}
          />
        </CreamSection>

        {/* Cierre pedido por la organización (23/09): "cerrar la página con
            una imagen limpia y potente... no agregar contenido después de
            esta imagen". */}
        <MediaStatement
          image={content("viajes.cierre.image")}
          imageAlt={t("cierre.imageAlt")}
          height={600}
          mobileFull
          // Sin cursiva (correcciones del 03/10, §2.9): la frase sigue el
          // lenguaje de las frases sobre imagen de la home —`text-h2`, oro
          // `primary-container`, recta—, que es la regla de "todas las frases
          // sobre imagen con la misma estética".
          text={t.rich("cierre.text", { br: () => <br /> })}
          width="wide"
          textClassName="text-h2"
          textColorClassName="text-primary-container"
        />
      </main>
      <Footer />
    </>
  );
}
