import "server-only";
import { AvisoOrganizacion } from "@/emails/AvisoOrganizacion";
import { myApplication } from "./my-application";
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
  tripId,
  applicationId,
}: {
  titulo: string;
  tripId: string;
  applicationId?: string;
}) {
  const app = await myApplication(tripId, applicationId);
  if (!app) return;

  const viaje = app.trip?.title ?? "un viaje";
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
