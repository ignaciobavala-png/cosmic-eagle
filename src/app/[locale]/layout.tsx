import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/site-url";
import { fontClassName } from "../fonts";
import "../globals.css";

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Site");

  return {
    metadataBase: new URL(SITE_URL),
    title: t("title"),
    description: t("description"),
    // La imagen de la vista previa al compartir un link. JPG y no WebP: hay
    // apps de mensajería que no muestran WebP. Una página que declare su propio
    // `openGraph` la reemplaza entera.
    openGraph: {
      type: "website",
      siteName: "Cosmic Eagle Journey",
      locale: locale === "en" ? "en_US" : "es_CL",
      images: [
        { url: "/img/compartir.jpg", width: 1200, height: 630, alt: "Cosmic Eagle" },
      ],
    },
    twitter: { card: "summary_large_image" },
    // Sin `alternates` a proposito: el layout no sabe en que pagina esta, y un
    // `languages` fijo aca declaraba la HOME como alterno de todas (`/viajes`
    // decia que su version en ingles era `/en`). El hreflang correcto por pagina
    // ya lo manda el proxy de next-intl como header `Link`
    // (`/viajes` ↔ `/en/viajes`, x-default al castellano).
    // Mientras el ingles no este publicado (boton apagado), `/en` no se indexa:
    // existe para trabajarlo, no para aparecer en Google a medias.
    ...(locale === "en"
      ? { robots: { index: false, follow: false } }
      : {}),
  };
}

/** Las dos versiones se prerenderizan: es lo que mantiene la home en `○`. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale} className={fontClassName}>
      <body className="min-h-full flex flex-col">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
