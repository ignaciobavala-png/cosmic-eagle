import { copyFor, rich, fill, type CopyOverrides } from "@/lib/email/templates";
import { BaseLayout, Greeting, CtaButton, Paragraph, Title } from "./BaseLayout";

/**
 * Correos 09 (documentación pendiente) y 10 (sólo el consentimiento). Lo manda
 * el cron unos días después del pago.
 */
export function FormulariosPendientes({
  nombre,
  viaje,
  falta,
  url,
  copy,
  locale = "es",
}: {
  nombre: string;
  viaje: string;
  /** Qué le falta: los dos, sólo el de salud o sólo la firma. */
  falta: "ambos" | "salud" | "consentimiento";
  url: string;
  copy?: CopyOverrides;
  /** Idioma de quien postuló (`applications.locale`). */
  locale?: "es" | "en";
}) {
  const k = copyFor("formularios", copy, locale);
  const salud = locale === "en" ? "the health form" : "el formulario de salud";
  const consent =
    locale === "en" ? "the informed consent" : "el consentimiento informado";
  const vars = {
    nombre,
    viaje,
    pendientes:
      falta === "ambos" ? `${salud} ${locale === "en" ? "and" : "y"} ${consent}` : salud,
  };
  const soloFirma = falta === "consentimiento";
  return (
    <BaseLayout
      preview={fill(soloFirma ? k.subject_consent : k.preview, vars)}
      locale={locale}
    >
      <Title>{fill(soloFirma ? k.title_consent : k.title, vars)}</Title>

      <Greeting nombre={nombre} locale={locale} />

      {soloFirma ? (
        <Paragraph preLine>{rich(k.consent_1, vars)}</Paragraph>
      ) : (
        <>
          <Paragraph preLine>{rich(k.p1, vars)}</Paragraph>
          <Paragraph preLine>{rich(k.p2, vars)}</Paragraph>
        </>
      )}

      <CtaButton href={url}>
        {fill(soloFirma ? k.button_consent : k.button, vars)}
      </CtaButton>
    </BaseLayout>
  );
}

export default FormulariosPendientes;
