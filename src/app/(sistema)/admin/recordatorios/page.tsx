import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { RemindersForm } from "./RemindersForm";

/**
 * Recordatorios antes del evento (pedido de la organización, 01/12): dos
 * mensajes que el sistema manda solo a quienes tienen su lugar aprobado, 10 y
 * 2 días antes por defecto. Se configura el mensaje y cuántos días antes sale.
 */
export default async function AdminRecordatoriosPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("event_reminders")
    .select("slot, enabled, days_before, subject, body, subject_en, body_en")
    .order("slot");

  return (
    <div>
      <Link href="/admin/correos" className="text-sm text-on-surface-variant hover:text-on-surface">
        ← Mailing
      </Link>
      <h1 className="mb-2 mt-3 font-display text-2xl text-primary-fixed-dim sm:text-3xl">
        Recordatorios antes del evento
      </h1>
      <p className="mb-8 max-w-2xl text-sm text-on-surface-variant">
        El sistema le escribe solo a cada persona con su lugar aprobado, unos días
        antes de su viaje o sesión. Elige cuántos días antes sale cada mensaje y
        qué dice. Se manda una sola vez por persona y por recordatorio, una vez al
        día (13:00 UTC). Quien se suma tarde recibe sólo el que le corresponde. Cada persona lo recibe en el idioma del sitio en que postuló.
      </p>
      {data?.length ? (
        <RemindersForm reminders={data} />
      ) : (
        <p className="text-sm text-error">
          No se encontraron los recordatorios. Falta aplicar la migración
          <code> 20261201120100_event_reminders</code>.
        </p>
      )}
    </div>
  );
}
