/**
 * Los dos idiomas del sitio (docs/I18N.md). El tipo vive aca para que las
 * funciones de formato no dependan de `next-intl`; el `es` por defecto mantiene
 * funcionando a quien todavia llama sin pasar nada (el panel, los correos).
 */
export type FormatLocale = "es" | "en";

const INTL_TAG: Record<FormatLocale, string> = {
  es: "es-CL",
  en: "en-US",
};

function intlTag(locale: FormatLocale = "es") {
  return INTL_TAG[locale];
}

// Postgres `date` llega como "YYYY-MM-DD". Hay que parsearlo como UTC y
// formatearlo en UTC: si no, el timezone local corre la fecha un dia hacia atras.
function parseDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`);
}

/**
 * Las fechas para el `{fechas}` de un correo: vacías si el nombre de la
 * experiencia ya las trae. La organización escribe la fecha en el nombre desde
 * el 08/10, y el correo salía «Egipto · 6 al 13 de abril de 2027 (6 - 13 abr
 * 2027)» (correcciones del 18/12, §7). Se toma como «ya la trae» que el nombre
 * diga el año en que empieza; la plantilla borra el paréntesis vacío.
 */
export function emailTripDates(
  title: string | null | undefined,
  startDate: string,
  endDate: string,
  locale: FormatLocale = "es"
) {
  if (title?.includes(startDate.slice(0, 4))) return "";
  return formatDateRangeCompact(startDate, endDate, locale);
}

/**
 * Rango compacto para las tarjetas de viaje: "15 - 20 oct 2024".
 * Si el rango cruza de mes o de año, repite la parte que cambia.
 */
export function formatDateRangeCompact(
  startDate: string,
  endDate: string,
  locale: FormatLocale = "es"
) {
  const start = parseDate(startDate);
  const end = parseDate(endDate);
  const tag = intlTag(locale);

  const day = (d: Date) =>
    d.toLocaleDateString(tag, { day: "numeric", timeZone: "UTC" });
  const monthYear = (d: Date) =>
    d.toLocaleDateString(tag, {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });

  if (startDate === endDate) return `${day(start)} ${monthYear(start)}`;

  return monthYear(start) === monthYear(end)
    ? `${day(start)} - ${day(end)} ${monthYear(end)}`
    : `${day(start)} ${monthYear(start)} - ${day(end)} ${monthYear(end)}`;
}

/**
 * Fecha de una jornada del programa: "viernes 11". La jornada 1 es el dia de
 * inicio del viaje, asi que se deriva sumando dias a `start_date` — el programa
 * no guarda fechas propias (ver src/lib/trip-schedule.ts).
 */
export function formatScheduleDay(
  startDate: string,
  day: number,
  locale: FormatLocale = "es"
) {
  const date = parseDate(startDate);
  date.setUTCDate(date.getUTCDate() + day - 1);

  return date.toLocaleDateString(intlTag(locale), {
    weekday: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * El aporte de un viaje: "USD 900".
 *
 * **Cada experiencia tiene su moneda** (`trips.currency`: CLP, USD o EUR, desde
 * el 06/11/2026). Hasta entonces todo estaba fijado en dolares (02/09, punto 6
 * de la consulta de cobros), y USD sigue siendo el valor por defecto. La moneda
 * del riel de cobro la aclara cada medio de pago, aparte.
 *
 * Es la unica funcion que imprime un precio: antes "USD" estaba escrito a mano
 * en tres pantallas y la cuarta lo omitia a proposito.
 */
export function formatAmount(
  price: number,
  locale: FormatLocale = "es",
  currency: string | null | undefined = "USD"
): string {
  return `${currency || "USD"} ${new Intl.NumberFormat(intlTag(locale), { maximumFractionDigits: 0 }).format(price)}`;
}

/**
 * Las monedas en que se puede cobrar una experiencia (desde el 06/11/2026; antes
 * era USD para todas). `trips.currency` las limita con un CHECK.
 */
export const TRIP_CURRENCIES = [
  { value: "CLP", label: "Pesos chilenos (CLP)" },
  { value: "USD", label: "Dólares (USD)" },
  { value: "EUR", label: "Euros (EUR)" },
] as const;

export function isTripCurrency(value: unknown): value is "CLP" | "USD" | "EUR" {
  return TRIP_CURRENCIES.some((c) => c.value === value);
}
