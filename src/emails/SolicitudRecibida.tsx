import { copyFor, rich, fill, type CopyOverrides } from "@/lib/email/templates";
import { BaseLayout, Greeting, CtaButton, Paragraph, Title } from "./BaseLayout";

/** Correo 01: acuse de la postulación. Lo dispara `submitApplication`. */
export function SolicitudRecibida({
  nombre,
  viaje,
  fechas,
  url,
  copy,
  locale = "es",
}: {
  nombre: string;
  viaje: string;
  fechas: string;
  url: string;
  copy?: CopyOverrides;
  /** El idioma en que la persona navegaba al enviar el filtro. */
  locale?: "es" | "en";
}) {
  const k = copyFor("recibida", copy, locale);
  const vars = { nombre, viaje, fechas };
  return (
    <BaseLayout preview={fill(k.preview, vars)} locale={locale}>
      <Title>{fill(k.title, vars)}</Title>

      <Greeting nombre={nombre} locale={locale} />

      <Paragraph preLine>{rich(k.p1, vars)}</Paragraph>

      <CtaButton href={url}>{fill(k.button, vars)}</CtaButton>
    </BaseLayout>
  );
}

export default SolicitudRecibida;
