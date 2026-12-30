import { copyFor, rich, fill, type CopyOverrides } from "@/lib/email/templates";
import { BaseLayout, Greeting, CtaButton, Paragraph, Title } from "./BaseLayout";
import { formatAmount } from "@/lib/format";

/**
 * Correo 08: recordatorio de la cuota pendiente. Lo manda el cron. `fechaLimite`
 * es `null` cuando el corte ya pasó: no se nombra una fecha vencida.
 */
export function RecordatorioSaldo({
  nombre,
  viaje,
  fechas,
  saldo,
  fechaLimite,
  url,
  moneda = "USD",
  copy,
  locale = "es",
}: {
  nombre: string;
  viaje: string;
  fechas: string;
  saldo: number;
  /** Ya formateada ("12 de octubre"). `null` si el corte ya paso. */
  fechaLimite: string | null;
  url: string;
  /** Moneda de la experiencia: CLP, USD o EUR. */
  moneda?: string;
  copy?: CopyOverrides;
  /** Idioma de quien postuló (`applications.locale`). */
  locale?: "es" | "en";
}) {
  const k = copyFor("saldo", copy, locale);
  const vars = { nombre, viaje, fechas, saldo: formatAmount(saldo, locale, moneda), fechaLimite };
  return (
    <BaseLayout preview={fill(k.preview, vars)} locale={locale}>
      <Title>{fill(k.title, vars)}</Title>

      <Greeting nombre={nombre} locale={locale} />

      <Paragraph preLine>{rich(fechaLimite ? k.deadline : k.no_deadline, vars)}</Paragraph>
      <Paragraph preLine>{rich(k.amounts, vars)}</Paragraph>
      <Paragraph preLine>{rich(k.p2, vars)}</Paragraph>

      <CtaButton href={url}>{fill(k.button, vars)}</CtaButton>
    </BaseLayout>
  );
}

export default RecordatorioSaldo;
