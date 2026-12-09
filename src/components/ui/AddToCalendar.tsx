import { CalendarPlus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { googleCalendarUrl, icsUrl, type CalendarTrip } from "@/lib/calendar";

/**
 * "Agregar al calendario" en el sitio (punto 12 del feedback, 09/12/2026): los
 * mismos dos links que el mail de cupo reservado, para quien borró el mail o se
 * inscribió antes de que existiera. Se muestra sólo con el cupo reservado (lo
 * decide quien lo usa). Links comunes, sin JS: Server Component.
 */
export async function AddToCalendar({
  trip,
  locale,
  className = "",
}: {
  trip: CalendarTrip;
  locale: "es" | "en";
  className?: string;
}) {
  const t = await getTranslations("Calendar");
  const link = "underline underline-offset-2 hover:text-white";
  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-small ${className}`}>
      <CalendarPlus size={16} aria-hidden className="shrink-0" />
      <span>{t("title")}</span>
      <a href={googleCalendarUrl(trip, locale)} target="_blank" rel="noopener noreferrer" className={link}>
        {t("google")}
      </a>
      <span aria-hidden>·</span>
      <a href={icsUrl(trip.id, locale)} className={link}>
        {t("other")}
      </a>
    </p>
  );
}
