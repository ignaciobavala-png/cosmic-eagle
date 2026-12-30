import { copyFor, rich, fill, type CopyOverrides } from "@/lib/email/templates";
import { BaseLayout, CtaButton, Greeting, Paragraph, Title } from "./BaseLayout";

/** Correo 20: inscripción completa. Lo dispara `submitConsent`, el último requisito. */
export function InscripcionCompleta({
  nombre,
  viaje,
  fechas,
  pendiente,
  url,
  copy,
  locale = "es",
}: {
  nombre: string;
  viaje: string;
  fechas: string;
  /** `null` cuando no queda nada por pagar; si no, el saldo ya formateado. */
  pendiente: string | null;
  url: string;
  copy?: CopyOverrides;
  locale?: "es" | "en";
}) {
  const k = copyFor("completa", copy, locale);
  const vars = { nombre, viaje, fechas };
  const estadoPago = pendiente
    ? `${locale === "en" ? "Outstanding balance" : "Saldo"}: ${pendiente}.`
    : locale === "en"
      ? "No further payments are due."
      : "No tienes pagos pendientes.";
  return (
    <BaseLayout preview={fill(k.preview, vars)} locale={locale}>
      <Title>{fill(k.title, vars)}</Title>
      <Greeting nombre={nombre} locale={locale} />
      <Paragraph preLine>{rich(k.p1, vars)}</Paragraph>
      <Paragraph>{estadoPago}</Paragraph>
      <Paragraph preLine>{rich(k.p2, vars)}</Paragraph>
      <CtaButton href={url}>{fill(k.button, vars)}</CtaButton>
    </BaseLayout>
  );
}

export default InscripcionCompleta;
