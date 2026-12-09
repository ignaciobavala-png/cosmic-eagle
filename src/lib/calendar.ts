/**
 * "Agregar al calendario" (punto 12 del feedback del 09/12/2026): el link de
 * Google Calendar y el archivo `.ics` (Apple, Outlook, el calendario del
 * celular) de una experiencia.
 *
 * Decisiones:
 * - **Un Retiro es de día completo**, del primer al último día. Una **Sesión
 *   con horario** va con su hora; sin horario, también de día completo.
 * - **Hora "flotante"** (sin zona): `trips` guarda `start_time` sin zona
 *   horaria, así que se agenda a la hora tal cual está cargada. Para quien está
 *   en el país del evento —el caso normal— es la hora correcta.
 * - **Sin dirección exacta**: `trips.address` es del bloque "Antes de llegar",
 *   que no se publica. Va ciudad y país.
 * - Lo agendado no se actualiza solo si cambia la fecha (es un archivo, no una
 *   suscripción).
 */

export type CalendarTrip = {
  id: string;
  title: string;
  type: string | null;
  start_date: string; // AAAA-MM-DD
  end_date: string | null;
  start_time: string | null; // HH:MM[:SS]
  end_time: string | null;
  city: string | null;
  country: string | null;
};

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmiceaglejourney.com";

function compactDate(date: string) {
  return date.replaceAll("-", "");
}

/** El día siguiente, AAAAMMDD: en los dos formatos el fin de día completo es exclusivo. */
function nextDay(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10).replaceAll("-", "");
}

function compactTime(time: string) {
  const [h = "00", m = "00", s = "00"] = time.split(":");
  return `${h.padStart(2, "0")}${m.padStart(2, "0")}${s.padStart(2, "0")}`;
}

type Span =
  | { allDay: true; start: string; end: string }
  | { allDay: false; start: string; end: string };

function span(trip: CalendarTrip): Span {
  const startDate = trip.start_date;
  const endDate = trip.end_date ?? trip.start_date;
  // Sólo las Sesiones (`ceremonia`) se agendan con hora: un Retiro de diez días
  // con "11:00" se leería como un único bloque de diez días a esa hora.
  if (trip.type === "ceremonia" && trip.start_time) {
    const start = `${compactDate(startDate)}T${compactTime(trip.start_time)}`;
    // Sin hora de fin, dos horas por defecto: un evento de duración cero no
    // aparece en algunos calendarios.
    let end: string;
    if (trip.end_time) {
      end = `${compactDate(endDate)}T${compactTime(trip.end_time)}`;
    } else {
      const [h, m] = trip.start_time.split(":").map(Number);
      const total = Math.min(h * 60 + m + 120, 23 * 60 + 59);
      end = `${compactDate(startDate)}T${String(Math.floor(total / 60)).padStart(2, "0")}${String(total % 60).padStart(2, "0")}00`;
    }
    return { allDay: false, start, end };
  }
  return { allDay: true, start: compactDate(startDate), end: nextDay(endDate) };
}

function place(trip: CalendarTrip) {
  return [trip.city, trip.country].filter(Boolean).join(", ");
}

/** Lo que la persona abre desde el evento: su solicitud, con los pasos y los datos. */
export function tripRequestUrl(tripId: string, locale: "es" | "en" = "es") {
  return locale === "en"
    ? `${SITE_URL}/en/experiences/${tripId}/apply`
    : `${SITE_URL}/viajes/${tripId}/solicitar`;
}

function details(trip: CalendarTrip, locale: "es" | "en") {
  const url = tripRequestUrl(trip.id, locale);
  return locale === "en"
    ? `Cosmic Eagle Journey. Your steps and details: ${url}`
    : `Cosmic Eagle Journey. Tus pasos y los datos del viaje: ${url}`;
}

export function googleCalendarUrl(trip: CalendarTrip, locale: "es" | "en" = "es") {
  const s = span(trip);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: trip.title,
    dates: `${s.start}/${s.end}`,
    details: details(trip, locale),
    location: place(trip),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** La ruta que sirve el `.ics` (ver `src/app/api/calendario/[id]/route.ts`). */
export function icsUrl(tripId: string, locale: "es" | "en" = "es") {
  return `${SITE_URL}/api/calendario/${tripId}${locale === "en" ? "?lang=en" : ""}`;
}

/** RFC 5545: escapar `\ ; ,` y los saltos de línea. */
function esc(text: string) {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** RFC 5545: ninguna línea pasa de 75 octetos; la continuación arranca con espacio. */
function fold(line: string) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let current = "";
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) {
      out.push(current);
      current = "";
      size = 0;
    }
    current += ch;
    size += n;
  }
  out.push(current);
  return out.join("\r\n ");
}

export function buildIcs(trip: CalendarTrip, locale: "es" | "en" = "es") {
  const s = span(trip);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cosmic Eagle Journey//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    // UID estable por experiencia: si la persona lo importa dos veces, el
    // calendario lo reconoce como el mismo evento en vez de duplicarlo.
    `UID:trip-${trip.id}@cosmiceaglejourney.com`,
    `DTSTAMP:${stamp}`,
    s.allDay ? `DTSTART;VALUE=DATE:${s.start}` : `DTSTART:${s.start}`,
    s.allDay ? `DTEND;VALUE=DATE:${s.end}` : `DTEND:${s.end}`,
    `SUMMARY:${esc(trip.title)}`,
    place(trip) ? `LOCATION:${esc(place(trip))}` : null,
    `DESCRIPTION:${esc(details(trip, locale))}`,
    `URL:${tripRequestUrl(trip.id, locale)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter((l): l is string => l !== null);
  return lines.map(fold).join("\r\n") + "\r\n";
}
