import type { Enums } from "@/lib/supabase/types";

/**
 * Recordatorios antes del evento (01/12): dos casillas configurables desde
 * /admin/recordatorios (10 y 2 días por defecto). La config vive en la tabla
 * `event_reminders`; esto es lo que comparten el cron y el panel.
 */
export type ReminderSlot = 1 | 2;

export const REMINDER_KIND: Record<ReminderSlot, Enums<"scheduled_email_kind">> = {
  1: "event_reminder_1",
  2: "event_reminder_2",
};

/** Variables que se pueden usar en el asunto y el mensaje. */
export const REMINDER_VARS = [
  { name: "nombre", desc: "el nombre de pila de la persona" },
  { name: "viaje", desc: "el nombre del viaje o la sesión" },
  { name: "fechas", desc: "las fechas del evento" },
  { name: "dias", desc: "los días que faltan" },
] as const;

export type ReminderRow = {
  slot: number;
  enabled: boolean;
  days_before: number;
  subject: string;
  body: string;
  subject_en: string | null;
  body_en: string | null;
};

/**
 * ¿Hoy toca mandar el recordatorio? La ventana es de dos días —`días` y
 * `días - 1`— y no una fecha exacta: el cron manda un solo correo por persona y
 * por corrida, así que si otro le gana ese día el recordatorio sale al
 * siguiente. Quien se suma tarde (aprobada con menos días de los configurados)
 * recibe sólo el que le corresponde.
 */
export function reminderDue(daysUntilStart: number, daysBefore: number) {
  return daysUntilStart <= daysBefore && daysUntilStart >= daysBefore - 1 && daysUntilStart >= 0;
}
