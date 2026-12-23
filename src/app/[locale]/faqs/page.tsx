import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PageHero } from "@/components/ui/PageHero";
import { CreamSection } from "@/components/ui/CreamSection";
import { Reveal } from "@/components/ui/Reveal";
import { TitleRule } from "@/components/ui/TitleRule";
import { FaqList } from "@/components/ui/FaqList";
import { getSiteContent, isEnabled } from "@/lib/site-content";
import { getFaqs, FAQ_PLACEMENTS } from "@/lib/faqs";
import { getTranslations, setRequestLocale } from "next-intl/server";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/faqs">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Faqs");

  return {
    title: t("meta.title"),
    description: t("meta.description"),
  };
}

/**
 * Se lee con el cliente sin cookies (`getFaqs`), asi que la pagina puede ser
 * estatica y revalidar cada hora. Los server actions de /admin/faqs hacen
 * `revalidatePath("/[locale]/faqs", "page")`, o una pregunta nueva tardaria
 * hasta una hora.
 */
export const revalidate = 3600;

/**
 * Preguntas frecuentes. Nacio porque "Salud y Seguridad" de /viajes ya remitia
 * acá ("visita nuestras FAQs") y era un link muerto del codigo aprobado. Esa
 * seccion salio el 17/09 (ver docs/COPY_HUERFANO.md §4), asi que hoy a /faqs se
 * llega por el footer: si vuelve a hacer falta un camino desde Experiencias,
 * hay que ponerlo a mano.
 *
 * El texto lo cargan ellas desde /admin/faqs: los dos juegos que escribio Sofia
 * estaban en los anexos de `web-cosmic-journey-ES.md`, que se perdio.
 *
 * No hace falta filtrar despublicadas acá: la policy `faqs_select_published` no
 * las deja salir de la base.
 */
export default async function FaqsPage({
  params,
}: PageProps<"/[locale]/faqs">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Faqs");
  const content = await getSiteContent(locale);
  const faqs = await getFaqs(locale);

  const blocks = FAQ_PLACEMENTS.filter((p) => faqs[p.value].length > 0);

  return (
    <>
      <Header />
      <main className="pt-[var(--navbar-h)]">
        <PageHero
          image={content("faqs.hero.image")}
          imageAlt={t("hero.imageAlt")}
          title={content("faqs.hero.title")}
          subtitle={content("faqs.hero.subtitle")}
          subtitleAlign={content("faqs.hero.subtitle.align")}
          scrollHint={t("hero.scrollHint")}
          scrollTo="preguntas"
          overlay={isEnabled(content("faqs.hero.overlay"))}
        />

        {/* La seccion NO es el elemento observado, a diferencia del resto del
            sitio. El umbral de `Reveal` se mide sobre lo observado, y el ratio
            de interseccion maximo alcanzable es alto-de-pantalla / alto-del-
            elemento: una seccion mas alta que unas pocas pantallas nunca llega
            al umbral y el contenido no aparece NUNCA (ver CLAUDE.md, sesion del
            28/08). Acá el alto lo decide la clienta —carga las preguntas que
            quiera— asi que no puede haber un umbral atado a él. Se revela solo
            el encabezado, que mide lo mismo siempre, y la lista queda visible
            desde el arranque. */}
        <CreamSection id="preguntas" full={false}>
          <div className="mx-auto max-w-3xl">
            {blocks.length === 0 ? (
              // Al salir a produccion la tabla esta vacia a proposito: el texto
              // es de la clienta. Sin esto la pagina quedaria en blanco.
              <Reveal amount={0.22} once={false}>
                {/* `w-fit`: el filete mide el ancho del titulo, no el de la
                    columna. */}
                <div className="w-fit">
                  <h2 className="font-display text-headline-md font-bold text-[#05125a] md:text-headline-lg">
                    {t("title")}
                  </h2>
                  <TitleRule tone="blue" className="mt-3 mb-7" />
                </div>
                <p className="text-body-md leading-relaxed text-[#05125a]">
                  {t("preparing")}
                </p>
              </Reveal>
            ) : (
              blocks.map((placement, index) => (
                <section
                  key={placement.value}
                  id={placement.value}
                  className={index > 0 ? "mt-16" : ""}
                >
                  <Reveal amount={0.22} once={false}>
                    <div className="w-fit">
                      <h2 className="font-display text-headline-md font-bold text-[#05125a] md:text-headline-lg">
                        {t(`placements.${placement.value}`)}
                      </h2>
                      <TitleRule tone="blue" className="mt-3 mb-7" />
                    </div>
                  </Reveal>

                  <FaqList
                    faqs={faqs[placement.value]}
                    align={content("faqs.respuestas.align")}
                  />
                </section>
              ))
            )}
          </div>
        </CreamSection>
      </main>
      <Footer />
    </>
  );
}
