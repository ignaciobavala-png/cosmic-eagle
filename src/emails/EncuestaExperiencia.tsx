import { copyFor, rich, fill, type CopyOverrides } from "@/lib/email/templates";
import { BaseLayout, Greeting, CtaButton, Paragraph, Title } from "./BaseLayout";

/**
 * Correo 12: encuesta de evaluación. El link lleva el token de la invitación
 * (`survey_invites`), no el de la persona.
 */
export function EncuestaExperiencia({
  nombre,
  viaje,
  url,
  copy,
  locale = "es",
}: {
  nombre: string;
  viaje: string;
  url: string;
  copy?: CopyOverrides;
  locale?: "es" | "en";
}) {
  const k = copyFor("encuesta", copy, locale);
  const vars = { nombre, viaje };
  return (
    <BaseLayout preview={fill(k.preview, vars)} locale={locale}>
      <Title>{fill(k.title, vars)}</Title>

      <Greeting nombre={nombre} locale={locale} />

      <Paragraph preLine>{rich(k.p1, vars)}</Paragraph>

      <CtaButton href={url}>{fill(k.button, vars)}</CtaButton>

    </BaseLayout>
  );
}

export default EncuestaExperiencia;
