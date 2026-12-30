import { copyFor, rich, fill, type CopyOverrides } from "@/lib/email/templates";
import { BaseLayout, Greeting, CtaButton, Paragraph, Title } from "./BaseLayout";
import { formatAmount } from "@/lib/format";

/**
 * Correo 02: postulación aprobada. Lo dispara `reviewApplication`.
 *
 * **Los datos bancarios no van en el correo** (protocolo del 29/12): se ven en
 * la cuenta. Lo único que viaja es el link de tarjeta de la experiencia.
 */
export function SolicitudAprobada({
  nombre,
  viaje,
  fechas,
  url,
  linkTarjeta = null,
  total = 0,
  sena = null,
  moneda = "USD",
  copy,
  locale = "es",
}: {
  nombre: string;
  viaje: string;
  fechas: string;
  url: string;
  /** Link de Encuadrado de la experiencia, si tiene. */
  linkTarjeta?: string | null;
  total?: number;
  /** `null` cuando el viaje se paga completo. */
  sena?: number | null;
  /** Moneda de la experiencia: CLP, USD o EUR. */
  moneda?: string;
  copy?: CopyOverrides;
  /** Idioma de quien postuló (`applications.locale`). */
  locale?: "es" | "en";
}) {
  const k = copyFor("aprobada", copy, locale);
  const vars = {
    nombre,
    viaje,
    fechas,
    total: formatAmount(total, locale, moneda),
    exigible: formatAmount(sena ?? total, locale, moneda),
    sena: sena ? formatAmount(sena, locale, moneda) : "",
  };
  return (
    <BaseLayout preview={fill(k.preview, vars)} locale={locale}>
      <Title>{fill(k.title, vars)}</Title>

      <Greeting nombre={nombre} locale={locale} />

      <Paragraph preLine>{rich(k.intro, vars)}</Paragraph>
      {total > 0 && <Paragraph preLine>{rich(k.price, vars)}</Paragraph>}
      {sena ? <Paragraph preLine>{rich(k.price_deposit, vars)}</Paragraph> : null}
      <Paragraph preLine>{rich(k.methods, vars)}</Paragraph>

      {linkTarjeta && <CtaButton href={linkTarjeta}>{fill(k.pay_link, vars)}</CtaButton>}

      <CtaButton href={url}>{fill(k.button, vars)}</CtaButton>
    </BaseLayout>
  );
}

export default SolicitudAprobada;
