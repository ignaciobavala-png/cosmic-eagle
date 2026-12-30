import { copyFor, rich, fill, type CopyOverrides } from "@/lib/email/templates";
import { BaseLayout, Greeting, CtaButton, Paragraph, Title, c, font } from "./BaseLayout";
import { Link, Text } from "react-email";
import { formatAmount } from "@/lib/format";

/**
 * Correos 05 (reserva), 06 (pago total) y 07 (saldo pagado) en una pieza. Lo
 * dispara `markPayment`. Si quedan requisitos, la persona los ve en su pantalla
 * de estado (`url`); el recordatorio 09 sale a los tres días.
 */
export function PagoRegistrado({
  nombre,
  viaje,
  fechas,
  sinCargo,
  esSena,
  saldoCompletado,
  montoPagado,
  saldo,
  total,
  abonado,
  url,
  calendario,
  moneda = "USD",
  copy,
  locale = "es",
}: {
  nombre: string;
  viaje: string;
  fechas: string;
  /** `waived`: invitacion o cupon. No hubo transferencia que acusar. */
  sinCargo: boolean;
  /** Pagó la reserva y queda saldo: correo 05. */
  esSena: boolean;
  /** Venía de la reserva y completó el saldo: correo 07. */
  saldoCompletado: boolean;
  montoPagado: number;
  saldo: number;
  total: number;
  /** Total recibido hasta ahora; `montoPagado` es sólo este pago. */
  abonado: number;
  url: string;
  /**
   * "Agregar al calendario" (punto 12 del feedback, 09/12). Sólo cuando hay
   * cupo: este mail es justamente el que lo confirma. Sin él, no sale.
   */
  calendario?: { google: string; ics: string } | null;
  /** Moneda de la experiencia: CLP, USD o EUR. */
  moneda?: string;
  copy?: CopyOverrides;
  /** Idioma de quien postuló (`applications.locale`). */
  locale?: "es" | "en";
}) {
  const k = copyFor("pago", copy, locale);
  const vars = {
    nombre,
    viaje,
    fechas,
    monto: formatAmount(montoPagado, locale, moneda),
    saldo: formatAmount(saldo, locale, moneda),
    total: formatAmount(total, locale, moneda),
    abonado: formatAmount(abonado, locale, moneda),
  };
  const variante = sinCargo
    ? "sin_cargo"
    : esSena
      ? "sena"
      : saldoCompletado
        ? "completo"
        : "pagado";
  return (
    <BaseLayout preview={fill(sinCargo ? k.subject_sin_cargo : k[`preview_${variante}`], vars)} locale={locale}>
      <Title>{fill(k[`title_${variante}`], vars)}</Title>

      <Greeting nombre={nombre} locale={locale} />

      <Paragraph preLine>{rich(k[`body_${variante}`], vars)}</Paragraph>

      {(variante === "sena" || variante === "completo") && (
        <Paragraph preLine>{rich(k.amounts, vars)}</Paragraph>
      )}

      <Paragraph preLine>{rich(k[`next_${sinCargo ? "pagado" : variante}`], vars)}</Paragraph>

      <CtaButton href={url}>
        {fill(variante === "sena" ? k.button_sena : k.button, vars)}
      </CtaButton>

      {calendario && (
        <Text style={{ margin: "0 0 18px", fontSize: "15px", lineHeight: "24px", fontFamily: font.body, color: c.text }}>
          {fill(k.calendario, vars)}{" "}
          <Link href={calendario.google} style={{ color: c.link, textDecoration: "underline" }}>
            {fill(k.calendario_google, vars)}
          </Link>
          {" · "}
          <Link href={calendario.ics} style={{ color: c.link, textDecoration: "underline" }}>
            {fill(k.calendario_ics, vars)}
          </Link>
        </Text>
      )}
    </BaseLayout>
  );
}

export default PagoRegistrado;
