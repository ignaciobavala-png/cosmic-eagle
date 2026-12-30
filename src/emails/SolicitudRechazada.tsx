import { copyFor, rich, fill, type CopyOverrides } from "@/lib/email/templates";
import { BaseLayout, Greeting, CtaButton, Paragraph, Title } from "./BaseLayout";

/**
 * Correo 04: postulación no aprobada. **No dice por qué**: puede ser un dato de
 * salud del filtro. El botón lleva al canal de atención (`url`).
 */
export function SolicitudRechazada({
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
  /** Idioma de quien postuló (`applications.locale`). */
  locale?: "es" | "en";
}) {
  const k = copyFor("rechazada", copy, locale);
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

export default SolicitudRechazada;
