"use server";

import { getCopyOverrides } from "@/lib/email/copy-store";
import { copyFor, fill } from "@/lib/email/templates";
import { revalidatePath } from "next/cache";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/redirect";
import { createClient } from "@/lib/supabase/server";
import { myApplication } from "@/lib/email/my-application";
import { notifyOrg, orgRecipients } from "@/lib/email/org";
import { sendEmail } from "@/lib/email/resend";
import { ComprobanteEnRevision } from "@/emails/ComprobanteEnRevision";
import { SolicitudRecibida } from "@/emails/SolicitudRecibida";
import { ComprobanteRecibido } from "@/emails/ComprobanteRecibido";
import { PAYMENT_SUMMARY_LABELS } from "@/lib/crm";
import { finalPrice } from "@/lib/discounts";
import { formatAmount } from "@/lib/format";
import { emailTripDates } from "@/lib/format";
import { localized } from "@/lib/localized";
import { todayUTC } from "@/lib/trip-dates";
import { dialCodeFor } from "@/lib/phone-countries";

export type ApplicationFormState = { error: string | null };

function str(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * El sí/no de una pregunta. Devuelve `null` cuando no vino ninguna de las dos
 * opciones: con la casilla tildable de antes eso era indistinguible de un "no",
 * y una respuesta de salud que nadie dio no puede guardarse como negativa.
 */
function yesNo(formData: FormData, key: string) {
  const value = formData.get(key);
  return value === "si" ? true : value === "no" ? false : null;
}

/**
 * Etapa 1 del flujo: el filtro corto que llenan TODOS, primerizos y
 * recurrentes (ver docs/FLUJO_INSCRIPCION.md). El formulario de salud extenso
 * llega después, en /viajes/[id]/salud, y sólo una vez aprobada y pagada.
 */
export async function submitApplication(
  tripId: string,
  _prevState: ApplicationFormState,
  formData: FormData
): Promise<ApplicationFormState> {
  const t = await getTranslations("Screening.errors");
  const locale = (await getLocale()) === "en" ? "en" : "es";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return await redirect(`/cuenta?next=/viajes/${tripId}/solicitar`);

  // El mismo cierre que hace la página, del lado del servidor: esconder el
  // formulario no alcanza, un server action es una URL y se le puede postear a
  // mano. No entra solicitud nueva a un viaje terminado ni a uno que no está
  // `open` — y esto no toca a quien ya postuló, que nunca pasa por acá.
  const { data: trip } = await supabase
    .from("trips")
    .select("status, end_date")
    .eq("id", tripId)
    .single();

  if (!trip || trip.status !== "open" || trip.end_date < todayUTC()) {
    return { error: t("tripClosed") };
  }

  const full_name = str(formData, "full_name");
  const email = str(formData, "email");
  const residence_country = str(formData, "residence_country");
  const previous_ceremonies = Number(str(formData, "previous_ceremonies"));

  const phone_country = str(formData, "phone_country");
  const phone_number = str(formData, "phone_number");
  const phone_dial = dialCodeFor(phone_country);

  if (!full_name || !email || !residence_country || !phone_number || !phone_dial) {
    return { error: t("incomplete") };
  }

  const phone = `+${phone_dial} ${phone_number}`;
  if (!Number.isInteger(previous_ceremonies) || previous_ceremonies < 0) {
    return { error: t("previousInvalid") };
  }

  // Las tres preguntas de Sofía (19/08/2026). Ninguna rechaza sola: el encuadre
  // es informativo, todas las solicitudes las lee Estela. Lo que sí exige el
  // trigger de aviso es que estén contestadas.
  const serious_illness = yesNo(formData, "serious_illness");
  const mental_health_treatment = yesNo(formData, "mental_health_treatment");
  const current_medication = yesNo(formData, "current_medication");

  if (
    serious_illness === null ||
    mental_health_treatment === null ||
    current_medication === null
  ) {
    return { error: t("healthAnswers") };
  }

  // Código de descuento (opcional). Se valida acá para avisar con claridad; el
  // monto lo recalcula la base al insertar, así que el navegador no lo decide.
  const discountCode = str(formData, "discount_code").toUpperCase();
  let discountCodeId: string | null = null;
  if (discountCode) {
    const { data: found } = await supabase.rpc("check_discount_code", {
      p_code: discountCode,
      p_trip_id: tripId,
    });
    if (!found?.[0]) {
      return {
        error: t("codeInvalid"),
      };
    }
    discountCodeId = found[0].id;
  }

  const { error } = await supabase.from("applications").insert({
    user_id: user.id,
    discount_code_id: discountCodeId,
    trip_id: tripId,
    full_name,
    email,
    locale,
    phone,
    residence_country,
    previous_ceremonies,
    serious_illness,
    serious_illness_detail: str(formData, "serious_illness_detail") || null,
    mental_health_treatment,
    mental_health_treatment_detail:
      str(formData, "mental_health_treatment_detail") || null,
    current_medication,
    current_medication_detail:
      str(formData, "current_medication_detail") || null,
    theme: str(formData, "theme") || null,
    comment: str(formData, "comment") || null,
  });

  if (error) {
    // El índice parcial `applications_one_active_per_trip_idx` deja una sola
    // solicitud viva por viaje: rechazada o vencida sí se puede volver a mandar.
    if (error.code === "23505") {
      return { error: t("alreadyActive") };
    }
    if (error.message.includes("discount_invalid")) {
      return { error: t("codeUnavailable") };
    }
    return { error: t("failed", { message: error.message }) };
  }

  // El acuse va después del insert y antes del redirect (que lanza). Si el mail
  // no sale, la solicitud ya está guardada igual — `sendEmail` no lanza nunca.
  await notifyReceived({ tripId, nombre: full_name, email, locale });
  await notifyOrg({ titulo: "Nueva postulación", tripId });

  return await redirect(`/viajes/${tripId}/solicitar`);
}

/**
 * Acuse de recibo al postulante.
 *
 * **A diferencia de los mails que salen del panel, un fallo acá NO se anota en
 * la casilla de avisos**: quien corre esta acción es el postulante, y no tiene
 * permiso de escribir en `admin_notifications` (esa policy es sólo admin). Si el
 * acuse no sale queda en los logs y nada más — es aceptable, porque el aviso que
 * Estela sí necesita (solicitud nueva) lo escribe el trigger de Postgres.
 */
async function notifyReceived({
  tripId,
  nombre,
  email,
  locale,
}: {
  tripId: string;
  nombre: string;
  email: string;
  /** El idioma en que la persona navegaba: es el del correo. */
  locale: "es" | "en";
}) {
  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmic-eagle.vercel.app";

  const { data: trip } = await supabase
    .from("trips")
    .select("title, title_en, start_date, end_date")
    .eq("id", tripId)
    .single();

  // Los textos editados en el panel están en castellano: sólo aplican al correo
  // en castellano (ver `copyFor`).
  const copy = locale === "es" ? await getCopyOverrides("recibida") : null;
  const title = trip ? localized(locale, trip.title, trip.title_en) : null;
  const prefix = locale === "en" ? "/en" : "";
  await sendEmail({
    to: email,
    subject: fill(copyFor("recibida", copy, locale).subject, {
      viaje: title ?? (locale === "en" ? "the trip" : "el viaje"),
    }),
    react: SolicitudRecibida({
      copy,
      locale,
      // Solo el primer nombre: el formulario pide nombre completo y "Hola María
      // Fernanda Gómez" suena a carta del banco.
      nombre: nombre.split(" ")[0],
      viaje: title ?? (locale === "en" ? "your trip" : "tu viaje"),
      fechas: trip ? emailTripDates(title, trip.start_date, trip.end_date, locale) : "",
      url: `${siteUrl}${prefix}/viajes/${tripId}/solicitar`,
    }),
  });
}

export type PaymentProofState = { error: string | null };

const PROOF_MAX_BYTES = 5 * 1024 * 1024;
const PROOF_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "application/pdf",
];

/**
 * El comprobante de pago que sube el postulante.
 *
 * Reemplaza al "te lo mando por WhatsApp" del proceso manual: el archivo queda
 * colgado de la solicitud y Estela lo mira desde el panel antes de marcar el
 * pago. **No cambia `payment_status` por su cuenta** — subir un papel no es
 * haber pagado, y ese es justamente el paso que decide una persona.
 *
 * El archivo va al bucket `comprobantes`, que es el único PRIVADO del proyecto:
 * lleva nombre, cuenta y a veces el saldo de quien transfiere. La ruta arranca
 * con el user_id porque es lo que chequea la policy de storage.
 */
export async function uploadPaymentProof(
  tripId: string,
  applicationId: string,
  _prevState: PaymentProofState,
  formData: FormData
): Promise<PaymentProofState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return await redirect(`/cuenta?next=/viajes/${tripId}/solicitar`);

  const file = formData.get("proof");

  if (!(file instanceof File) || file.size === 0) {
    return { error: "Elige el archivo del comprobante." };
  }
  if (!PROOF_TYPES.includes(file.type)) {
    return { error: "El comprobante tiene que ser una imagen o un PDF." };
  }
  if (file.size > PROOF_MAX_BYTES) {
    return { error: "El archivo no puede superar los 5MB." };
  }

  const ext =
    file.type === "application/pdf"
      ? "pdf"
      : file.name.split(".").pop()?.toLowerCase() || "jpg";
  // Nombre único: los comprobantes se acumulan (seña y saldo son dos), así que
  // no se pisan entre ellos como sí hace el avatar.
  const path = `${user.id}/${applicationId}/${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("comprobantes")
    .upload(path, file, { contentType: file.type });

  if (uploadError) {
    return { error: "No se pudo subir el archivo. Prueba de nuevo." };
  }

  // La fila es la que vale: es la que dispara el aviso al panel y la única por
  // la que el comprobante se puede encontrar. Un archivo sin fila queda
  // huérfano y no lo ve nadie — no se borra acá porque el postulante no tiene
  // DELETE sobre el bucket, y dárselo le permitiría hacer desaparecer un
  // comprobante ya revisado.
  const note = str(formData, "note") || null;
  const { error } = await supabase.from("payment_proofs").insert({
    application_id: applicationId,
    storage_path: path,
    note,
  });

  if (error) {
    return { error: `No se pudo registrar el comprobante: ${error.message}` };
  }

  // Después del insert: el comprobante ya quedó y la campanita ya la escribió el
  // trigger. Si el mail no sale, `sendEmail` no lanza y el postulante no se entera.
  await notifyOrgPaymentProof({ applicationId, tripId, note });
  await notifyProofReceived({ applicationId, tripId });

  revalidatePath("/[locale]/viajes/[id]/solicitar", "page");
  return { error: null };
}

/**
 * Mail a la organización cuando llega un comprobante (`ComprobanteRecibido`).
 *
 * La campanita del panel ya la escribe el trigger `private.notify_payment_proof`;
 * esto es el mismo aviso por correo, para que no dependa de entrar al panel.
 *
 * Va a una casilla fija de la org (`ORG_NOTIFY_EMAIL`, por defecto booking@) y
 * no a los admins de `profiles`: quien corre esto es el postulante, que por RLS
 * no puede leer los perfiles del equipo, y abrir el cliente service role sólo
 * para eso no se justifica (ver `src/lib/supabase/admin.ts`). Varias casillas
 * van separadas por coma.
 *
 * Un fallo NO se anota en la casilla de avisos, por lo mismo que el acuse de
 * `notifyReceived`: el postulante no puede escribir en `admin_notifications`. El
 * aviso del panel existe igual, porque lo escribe el trigger.
 */
async function notifyOrgPaymentProof({
  applicationId,
  tripId,
  note,
}: {
  applicationId: string;
  tripId: string;
  note: string | null;
}) {
  const recipients = orgRecipients();
  if (!recipients.length) return;

  const app = await myApplication(tripId, applicationId);
  if (!app) return;

  const trip = app.trip;
  const viaje = trip?.title ?? "un viaje";
  const moneda = trip?.currency ?? "USD";
  const montos = trip
    ? [
        `Total ${formatAmount(finalPrice(trip.price, app.discount_amount), "es", moneda)}`,
        trip.deposit_amount ? `reserva ${formatAmount(trip.deposit_amount, "es", moneda)}` : null,
        `registrado hasta ahora ${formatAmount(app.amount_paid ?? 0, "es", moneda)}`,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmic-eagle.vercel.app";
  const subject = `Comprobante de pago: ${app.full_name} · ${viaje}`;

  for (const to of recipients) {
    await sendEmail({
      to,
      subject,
      react: ComprobanteRecibido({
        nombre: app.full_name,
        email: app.email,
        viaje,
        estadoPago: PAYMENT_SUMMARY_LABELS[app.payment_status],
        montos,
        nota: note,
        url: `${siteUrl}/admin/solicitudes/${applicationId}`,
      }),
    });
  }
}

/** Correo 16: acuse al postulante. Subir un comprobante no confirma el pago. */
async function notifyProofReceived({
  applicationId,
  tripId,
}: {
  applicationId: string;
  tripId: string;
}) {
  const app = await myApplication(tripId, applicationId);
  if (!app) return;

  const locale: "es" | "en" = app.locale === "en" ? "en" : "es";
  const viaje = app.trip
    ? localized(locale, app.trip.title, app.trip.title_en)
    : locale === "en" ? "your trip" : "tu viaje";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmic-eagle.vercel.app";
  const copy = await getCopyOverrides("comprobante");

  await sendEmail({
    to: app.email,
    subject: fill(copyFor("comprobante", copy, locale).subject, { viaje }),
    react: ComprobanteEnRevision({
      copy,
      locale,
      nombre: app.full_name.split(" ")[0],
      viaje,
      url: `${siteUrl}${locale === "en" ? "/en" : ""}/viajes/${tripId}/solicitar`,
    }),
  });
}

export type TransferNoticeState = { error: string | null };

/** El botón «Informar mi transferencia». El panel lo anota `notify_transfer`; acá sale el correo. */
export async function notifyTransfer(
  tripId: string,
  applicationId: string
): Promise<TransferNoticeState> {
  const supabase = await createClient();
  const { data: avisado, error } = await supabase.rpc("notify_transfer", {
    p_application_id: applicationId,
  });
  if (error) return { error: "No pudimos enviar el aviso. Vuelve a intentarlo." };

  // `false`: ya avisó hace poco (o ya no hay nada que pagar). No se remanda.
  if (avisado) {
    await notifyOrg({ titulo: "Aviso de transferencia", tripId, applicationId });
  }

  revalidatePath("/[locale]/viajes/[id]/solicitar", "page");
  return { error: null };
}
