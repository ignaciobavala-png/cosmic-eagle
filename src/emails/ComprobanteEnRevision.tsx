import { copyFor, rich, fill, type CopyOverrides } from "@/lib/email/templates";
import { BaseLayout, CtaButton, Greeting, Paragraph, Title } from "./BaseLayout";

/** Correo 16: acuse al postulante de que llegó su comprobante. No confirma el pago. */
export function ComprobanteEnRevision({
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
  const k = copyFor("comprobante", copy, locale);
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

export default ComprobanteEnRevision;
