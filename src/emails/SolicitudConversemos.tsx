import { copyFor, rich, fill, type CopyOverrides } from "@/lib/email/templates";
import { BaseLayout, Greeting, CtaButton, Paragraph, Title } from "./BaseLayout";

/**
 * Correo 03: entrevista requerida. Lo dispara `reviewApplication` al pasar a
 * `needs_conversation`. **No dice qué aspecto hay que mirar**: suele ser un dato
 * de salud y no se manda por mail.
 */
export function SolicitudConversemos({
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
  const k = copyFor("conversemos", copy, locale);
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

export default SolicitudConversemos;
