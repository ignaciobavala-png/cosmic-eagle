import "server-only";
import { AvisoOrganizacion } from "@/emails/AvisoOrganizacion";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "./resend";

/**
 * Las casillas de la organización (`ORG_NOTIFY_EMAIL`, por defecto booking@;
 * varias separadas por coma). No salen de `profiles`: quien dispara estos avisos
 * es el postulante, que por RLS no lee los perfiles del equipo.
 */
export function orgRecipients() {
  return (process.env.ORG_NOTIFY_EMAIL ?? "booking@cosmiceaglejourney.com")
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean);
}

/**
 * Avisa por correo lo que hasta ahora sólo aparecía en la campanita. Se llama
 * con la sesión del postulante, que puede leer su propia solicitud.
 * `sendEmail` no lanza: un fallo acá no frena el envío del formulario.
 */
export async function notifyOrg({
  titulo,
  userId,
  tripId,
  applicationId,
}: {
  titulo: string;
  userId: string;
  tripId: string;
  applicationId?: string;
}) {
  const supabase = await createClient();
  let query = supabase
    .from("applications")
    .select("id, full_name, email, trips(title)")
    .eq("user_id", userId)
    .eq("trip_id", tripId);
  if (applicationId) query = query.eq("id", applicationId);
  const { data: app } = await query
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!app) return;

  const viaje = app.trips?.title ?? "un viaje";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmiceaglejourney.com";

  for (const to of orgRecipients()) {
    await sendEmail({
      to,
      subject: `${titulo}: ${app.full_name} · ${viaje}`,
      react: AvisoOrganizacion({
        titulo,
        nombre: app.full_name,
        email: app.email,
        viaje,
        url: `${siteUrl}/admin/solicitudes/${app.id}`,
      }),
    });
  }
}
