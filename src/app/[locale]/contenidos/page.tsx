import type { Metadata } from "next";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PageHero } from "@/components/ui/PageHero";
import { CreamSection, GOLD } from "@/components/ui/CreamSection";
import {
  ContentLibrary,
  type LibraryArticle,
} from "@/components/ui/ContentLibrary";
import { HideOnTopic } from "@/components/ui/HideOnTopic";
import { LibraryScroll } from "@/components/ui/LibraryScroll";
import { createClient } from "@/lib/supabase/server";
import { localized } from "@/lib/localized";
import { getSiteContent, isEnabled } from "@/lib/site-content";
import {
  ARTICLE_CATEGORY_LIST,
  compareArticles,
  parseArticleBody,
} from "@/lib/article";
import { canRead } from "@/lib/content-access";
import { viewerContentLevel } from "@/lib/content-access-server";
import { IMAGES } from "@/lib/constants";
import { getTranslations, setRequestLocale } from "next-intl/server";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/contenidos">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Contenidos");

  return {
    title: t("meta.title"),
    description: t("meta.description"),
  };
}

/**
 * Biblioteca de contenidos, según los pedidos de la organización del 23/09
 * (docs/entregas/2026-09-23-feedback-org/CEJ_Correcciones_Contenidos.docx) y
 * del 08/10: un índice de cinco tarjetas de tema, los textos del tema elegido,
 * y la lectura dentro de un recuadro acotado sin salir de la biblioteca. Toda
 * la interacción vive en `ContentLibrary`.
 *
 * **Se lee la vista `articles_public` para el listado** (trae los metadatos de
 * TODO lo publicado, incluido lo que esta persona no puede leer: la clienta pide
 * ver las categorias y las portadas con candado, no la ausencia) y **la tabla
 * `articles` para el cuerpo**. La policy filtra la tabla, asi que de acá sólo
 * salen los cuerpos que la RLS dejó pasar: lo cerrado viaja sin `blocks` y su
 * tarjeta abre la ficha, donde vive el muro y el canje del código.
 *
 * No hace falta filtrar borradores: la policy `articles_select_published` no los
 * deja salir de la base (a diferencia de `trips`, donde el filtro lo hace cada
 * página).
 */
export default async function ContenidosPage({
  params,
}: PageProps<"/[locale]/contenidos">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const content = await getSiteContent(locale);

  return (
    <>
      <Header />
      <main className="pt-[var(--navbar-h)]">
        <Suspense fallback={null}>
          <HideOnTopic topic="testimonios">
            <PageHero
              image={content("contenidos.hero.image")}
              title={content("contenidos.hero.title")}
              subtitle={content("contenidos.hero.subtitle")}
              subtitleAlign={content("contenidos.hero.subtitle.align")}
              height="full"
              onNavy
              overlay={isEnabled(content("contenidos.hero.overlay"))}
              titleClassName="text-primary-container"
              titleSize="h2"
              titleRule="gold"
              raised
            />
          </HideOnTopic>
        </Suspense>

        {/* La biblioteca vive sobre la banda dorada. La marca de agua, que
            necesita recorte, vive en su propia capa absoluta: el envoltorio no
            lleva `overflow-hidden` (lo pedía el menú `sticky` de temas que
            hubo hasta el 08/10, y sigue siendo lo seguro si vuelve algo fijo). */}
        <CreamSection
          id="biblioteca"
          background={GOLD}
          full={false}
          className="relative"
        >
          <Suspense fallback={null}>
            <LibraryScroll target="biblioteca" />
          </Suspense>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
          >
            <img
              src={IMAGES.simboloCirculos}
              alt=""
              className="absolute -right-16 -top-12 w-[190px] opacity-[0.16] md:-right-32 md:-top-16 md:w-[460px]"
            />
            <img
              src={IMAGES.simboloCirculos}
              alt=""
              className="absolute -bottom-20 -left-16 w-[160px] opacity-[0.12] md:-bottom-28 md:-left-36 md:w-[380px]"
            />
          </div>

          {/* Una pantalla exacta (la organización, 23/12): la ventana menos el
              navbar y el padding de la sección (10rem / 12rem). Con más
              contenido crece. El alto va afuera del `Suspense`, para que la
              página no salte cuando llegan los textos. */}
          <div className="relative z-10 mx-auto flex min-h-[calc(100svh-var(--navbar-h)-10rem)] w-full max-w-narrative flex-col justify-center md:min-h-[calc(100svh-var(--navbar-h)-12rem)]">
            <Suspense fallback={null}>
              <Library locale={locale} />
            </Suspense>
          </div>
        </CreamSection>
      </main>
      <Footer />
    </>
  );
}

/** Los cuerpos legibles, con el inglés sólo cuando hace falta. */
async function readBodies(
  supabase: Awaited<ReturnType<typeof createClient>>,
  locale: string
) {
  if (locale === "en") {
    return supabase
      .from("articles")
      .select("slug, body, body_en, body_format, audio_url, audio_url_en");
  }
  const { data } = await supabase
    .from("articles")
    .select("slug, body, body_format, audio_url");
  return { data: data?.map((row) => ({ ...row, body_en: null, audio_url_en: null })) ?? null };
}

/**
 * La biblioteca, aparte de la página para que llegue por streaming: la portada
 * se ve enseguida y no espera a los textos.
 */
async function Library({ locale }: { locale: string }) {
  const tCat = await getTranslations("ArticleCategories");
  const content = await getSiteContent(locale);

  const supabase = await createClient();

  // Las tres a la vez: en fila eran cuatro viajes a la base, uno atrás de otro,
  // antes de mostrar nada (reclamo de la organización, 23/12). El inglés de los
  // cuerpos se pide sólo en /en: es un tercio del peso.
  const [{ data: metas }, viewerLevel, { data: readable }] = await Promise.all([
    supabase
      .from("articles_public")
      .select(
        "slug, title, title_en, excerpt, excerpt_en, category, access_level, cover_url"
      ),
    viewerContentLevel(supabase),
    // El cuerpo, sólo de lo que la RLS deja leer. `articles_public` no expone
    // `body` a propósito.
    readBodies(supabase, locale),
  ]);

  // En /en cada campo usa su `_en` si está cargado (docs/I18N.md §6).
  const audioBySlug = new Map(
    (readable ?? []).map((row) => [
      row.slug,
      (locale === "en" && row.audio_url_en) || row.audio_url,
    ])
  );
  // Un HTML subido no se lee "en linea" como texto: sin cuerpo parseado, la
  // tarjeta navega a /contenidos/<slug>, donde se dibuja en su iframe.
  const bodyBySlug = new Map(
    (readable ?? [])
      .filter((row) => row.body_format !== "html")
      .map((row) => [row.slug, localized(locale, row.body, row.body_en)])
  );

  // Sin `.order()` en la consulta: el orden lo pone `compareArticles` sobre el
  // título ya localizado — por categoría y alfabético (feedback del 09/12).
  const articles: LibraryArticle[] = (metas ?? []).map((meta): LibraryArticle => {
    const slug = meta.slug!;
    const locked = !canRead(meta.access_level ?? "miembros", viewerLevel);
    const body = locked ? null : (bodyBySlug.get(slug) ?? null);

    return {
      slug,
      title: localized(locale, meta.title!, meta.title_en),
      excerpt: localized(locale, meta.excerpt, meta.excerpt_en),
      category: meta.category!,
      cover_url: meta.cover_url,
      locked,
      blocks: body ? parseArticleBody(body) : null,
      audio_url: body ? (audioBySlug.get(slug) ?? null) : null,
    };
  }).sort(compareArticles);

  const categories = ARTICLE_CATEGORY_LIST.map((category) => ({
    value: category.value,
    label: tCat(category.value),
    image: content(`contenidos.tema.${category.value}.image` as const),
  }));

  return (
    <ContentLibrary
      categories={categories}
      articles={articles}
      testimonialsVideo={content("contenidos.testimonios.video")}
    />
  );
}
