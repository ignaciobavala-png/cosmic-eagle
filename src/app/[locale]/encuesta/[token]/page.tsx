import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { funnelSurface, panel, panelBody, panelTitle } from "@/components/forms/styles";
import { createClient } from "@/lib/supabase/server";
import { localized } from "@/lib/localized";
import { SURVEY_CLOSING, SURVEY_INTRO, SURVEY_UI, type SurveyLocale } from "@/lib/survey";
import { SurveyForm } from "./SurveyForm";

/**
 * La encuesta de experiencia (correo [9], pedido de la organización del 16/12).
 *
 * Se entra **sólo por el link del correo**: el token identifica la invitación,
 * no a la persona, y no pide sesión. Las respuestas se guardan anónimas (ver la
 * migración 20261216120000). Un token que no existe da 404; uno ya usado
 * muestra el aviso en vez del formulario.
 *
 * Dinámica (lee el token) y fuera de los buscadores.
 */
export const metadata: Metadata = {
  title: "Encuesta de experiencia | Cosmic Eagle",
  robots: { index: false, follow: false },
};

export default async function EncuestaPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale: routeLocale, token } = await params;
  setRequestLocale(routeLocale);
  const locale: SurveyLocale = routeLocale === "en" ? "en" : "es";

  const supabase = await createClient();
  const { data } = await supabase.rpc("survey_invite", { p_token: token });
  const invite = data?.[0];
  if (!invite) notFound();

  const intro = SURVEY_INTRO[locale];
  const closing = SURVEY_CLOSING[locale];
  const ui = SURVEY_UI[locale];
  const viaje = localized(locale, invite.trip_title, invite.trip_title_en);

  return (
    <>
      <Header />
      <main className={`pt-[var(--navbar-h)] ${funnelSurface}`}>
        <div className="mx-auto max-w-3xl px-5 py-16 md:py-20">
          <div className="mb-10">
            <span className="mb-3.5 block text-label-sm font-bold uppercase tracking-[0.21em] text-primary-container">
              {intro.eyebrow}
            </span>
            <h1 className="mb-2.5 font-display text-display-mobile md:text-display-lg font-bold text-white">
              {viaje}
            </h1>
          </div>

          <div className={`p-6 md:p-8 ${panel}`}>
            {invite.answered ? (
              <div className="py-6 text-center">
                <h2 className={panelTitle}>{ui.answeredTitle}</h2>
                <p className={`mt-3 ${panelBody}`}>{ui.answeredBody}</p>
              </div>
            ) : (
              <>
                <h2 className={panelTitle}>{intro.title}</h2>
                {intro.paragraphs.map((p) => (
                  <p key={p} className={`mt-3 text-small leading-relaxed ${panelBody}`}>
                    {p}
                  </p>
                ))}
                <div className={`mt-8 border-t pt-8 border-white/[0.12]`}>
                  <SurveyForm token={token} locale={locale} />
                </div>
              </>
            )}
          </div>

          <div className="mt-10 text-center">
            <p className="text-small text-white/65">{closing.support}</p>
            <p className="mt-3 font-display text-lead text-primary-container">{closing.thanks}</p>
            <p className="mt-2 text-label-sm uppercase tracking-[0.21em] text-white/55">
              Cosmic Eagle Journey
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
