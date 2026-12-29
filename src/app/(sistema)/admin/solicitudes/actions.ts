"use server";

import { finalPrice } from "@/lib/discounts";
import { getCopyOverrides } from "@/lib/email/copy-store";
import { copyFor, fill } from "@/lib/email/templates";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email/resend";
import { createAdminNotification } from "@/lib/notifications";
import { getActivePaymentMethods } from "@/lib/payments";
import { SolicitudAprobada } from "@/emails/SolicitudAprobada";
import { SolicitudRechazada } from "@/emails/SolicitudRechazada";
import { SolicitudConversemos } from "@/emails/SolicitudConversemos";
import { PagoRegistrado } from "@/emails/PagoRegistrado";
import { googleCalendarUrl, icsUrl } from "@/lib/calendar";
import { emailTripDates } from "@/lib/format";
import { localized } from "@/lib/localized";
import type { Enums } from "@/lib/supabase/types";

export async function reviewApplication(
  id: string,
  status: Enums<"application_status">
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Se lee antes del update: hace falta el estado ANTERIOR para no remandar el
  // mail si alguien vuelve a apretar "Aprobar" sobre una solicitud ya aprobada,
  // y de paso trae los datos del mail en la misma consulta.
  const { data: application } = await supabase
    .from("applications")
    .select(
      "user_id, full_name, email, locale, status, trip_id, discount_amount, trips(title, title_en, start_date, end_date, price, currency, deposit_amount, payment_url)"
    )
    .eq("id", id)
    .single();

  if (application?.user_id === user?.id) {
    throw new Error("No puedes revisar tu propia solicitud.");
  }

  const { error } = await supabase
    .from("applications")
    .update({
      status,
      reviewed_by: user?.id ?? null,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    throw new Error(`No se pudo actualizar la solicitud: ${error.message}`);
  }

  // El mail sale después del update: si Resend falla, la aprobación ya está
  // hecha en la base. Solo se manda al aprobar, y solo en la transición: un
  // segundo click no vuelve a escribirle a la persona.
  if (status === "approved" && application && application.status !== "approved") {
    await notifyApproved({
      id,
      nombre: application.full_name,
      email: application.email,
      locale: application.locale === "en" ? "en" : "es",
      tripId: application.trip_id,
      trip: application.trips,
      descuento: application.discount_amount,
    });
  }

  // El rechazo también se avisa: sin mail, la persona se entera sólo si vuelve
  // a entrar al sitio a mirar el estado. `expired` no manda nada — es una
  // invalidación administrativa, no una respuesta a la persona.
  if (status === "rejected" && application && application.status !== "rejected") {
    await notifyRejected({
      id,
      nombre: application.full_name,
      email: application.email,
      locale: application.locale === "en" ? "en" : "es",
      trip: application.trips,
    });
  }

  // "Conversemos": ni aprobada ni rechazada. Es el correo [2A] del documento de
  // Sofia y el unico camino que vuelve al principio — despues de hablar, Estela
  // mueve la solicitud a `approved` o a `rejected` desde el mismo panel, y ese
  // segundo movimiento dispara el mail que corresponda.
  if (
    status === "needs_conversation" &&
    application &&
    application.status !== "needs_conversation"
  ) {
    await notifyConversation({
      id,
      nombre: application.full_name,
      email: application.email,
      locale: application.locale === "en" ? "en" : "es",
      trip: application.trips,
    });
  }

  revalidatePath("/admin/solicitudes");
  revalidatePath(`/admin/solicitudes/${id}`);
  // La ficha del CRM también decide y cobra: sin esto mostraría el estado viejo.
  revalidatePath("/admin/crm");
  revalidatePath("/admin/crm/[id]", "page");
}

/**
 * El pago lo registra Estela a mano: no hay pasarela elegida todavía (ver
 * docs/FLUJO_INSCRIPCION.md). Es el escalón que habilita la etapa 2, así que
 * mientras no exista el cobro automático esto es lo que destraba el flujo.
 */
export async function markPayment(
  id: string,
  paymentStatus: Enums<"payment_status">,
  reference: string,
  /** Total recibido hasta ahora, no lo de este pago. Ver PaymentControls. */
  amountPaid = 0
) {
  const supabase = await createClient();

  // Igual que en la revisión: hace falta el estado ANTERIOR del pago para no
  // remandar el aviso si se vuelve a apretar el mismo botón, y de paso trae los
  // datos del mail en la misma consulta.
  const { data: application } = await supabase
    .from("applications")
    .select(
      "full_name, email, locale, status, payment_status, trip_id, previous_ceremonies, discount_amount, trips(title, title_en, start_date, end_date, price, currency, deposit_amount, type, start_time, end_time, city, country)"
    )
    .eq("id", id)
    .single();

  const { error } = await supabase
    .from("applications")
    .update({
      payment_status: paymentStatus,
      paid_at: paymentStatus === "pending" ? null : new Date().toISOString(),
      payment_reference: reference.trim() || null,
      // "Sin pagar" vuelve el contador a cero y "sin cargo" no tiene monto que
      // registrar: en los dos casos guardar el número tecleado dejaría un saldo
      // fantasma en la pantalla de la persona.
      amount_paid:
        paymentStatus === "pending" || paymentStatus === "waived"
          ? 0
          : Math.max(0, amountPaid),
    })
    .eq("id", id);

  if (error) {
    throw new Error(`No se pudo registrar el pago: ${error.message}`);
  }

  // Este es el mail que destraba la etapa 2. Sólo en la transición desde
  // `pending`, y sólo si la solicitud ya está aprobada: marcar el pago de una
  // solicitud que todavía no se aprobó no le confirma ningún cupo a nadie.
  // Sale en cualquier cambio real de estado de pago, no sólo desde `pending`:
  // el salto de seña a pagado es el correo [3C] ("tu pago está completo") y
  // antes no avisaba nada. Sigue exigiendo la aprobación —marcar el pago de una
  // solicitud sin aprobar no le confirma el cupo a nadie— y sigue siendo sólo en
  // la transición, así que apretar dos veces el mismo botón no remanda.
  if (
    paymentStatus !== "pending" &&
    application &&
    application.payment_status !== paymentStatus &&
    application.status === "approved"
  ) {
    await notifyPaid({
      id,
      nombre: application.full_name,
      email: application.email,
      locale: application.locale === "en" ? "en" : "es",
      tripId: application.trip_id,
      trip: application.trips,
      sinCargo: paymentStatus === "waived",
      // Correo [3] contra [3A] del documento de Sofía: "tu pago fue confirmado"
      // y "tu cupo está reservado" son dos mensajes distintos, y el segundo
      // tiene que decir cuánto falta.
      esSena: paymentStatus === "deposit_paid",
      saldoCompletado:
        paymentStatus === "paid" && application.payment_status === "deposit_paid",
      montoPagado: Math.max(0, amountPaid),
      saldo: Math.max(
        0,
        finalPrice(application.trips?.price ?? 0, application.discount_amount) -
          Math.max(0, amountPaid)
      ),
      // Mismo criterio que la vista `my_applications`: primeriza es la que
      // declaró cero ceremonias, y es la única que tiene etapa 2 (no existe un
      // `health_form_returning`).
      esPrimeriza: application.previous_ceremonies === 0,
    });
  }

  revalidatePath("/admin/solicitudes");
  revalidatePath(`/admin/solicitudes/${id}`);
  // La ficha del CRM también decide y cobra: sin esto mostraría el estado viejo.
  revalidatePath("/admin/crm");
  revalidatePath("/admin/crm/[id]", "page");
}

async function notifyApproved({
  id,
  nombre,
  email,
  tripId,
  trip,
  descuento = 0,
  locale = "es",
}: {
  descuento?: number;
  id: string;
  nombre: string;
  email: string;
  locale?: "es" | "en";
  tripId: string;
  trip: {
    title: string; title_en?: string | null;
    start_date: string;
    end_date: string;
    price: number;
    currency: string;
    deposit_amount: number | null;
    payment_url?: string | null;
  } | null;
}) {
  const titulo = trip ? localized(locale, trip.title, trip.title_en) : null;
  const elViaje = titulo ?? (locale === "en" ? "the trip" : "el viaje");
  const tuViaje = titulo ?? (locale === "en" ? "your trip" : "tu viaje");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmic-eagle.vercel.app";

  // Los medios de cobro se leen acá y viajan dentro del mail: aprobar es
  // justamente el momento en que la persona necesita saber cómo pagar (ver
  // docs/PAGOS.md). Si Estela todavía no cargó ninguno, el mail cae en "te
  // escribimos con los datos" y nadie se entera del faltante salvo ella, que lo
  // ve avisado en /admin/pagos.
  const medios = await getActivePaymentMethods(locale);
  // El link de Encuadrado es de la experiencia, no un riel: va primero, igual
  // que en la pantalla de estado.
  const tarjeta = trip?.payment_url
    ? [
        {
          id: "encuadrado",
          label: locale === "en" ? "Pay by card" : "Pagar con tarjeta",
          audience: null,
          instructions:
            locale === "en"
              ? "Processed by Encuadrado; a card fee may apply. Afterwards, upload your receipt from your account."
              : "Lo cobra Encuadrado y puede tener un recargo por comisión. Después sube el comprobante desde tu cuenta.",
          currency: null,
          link_url: trip.payment_url,
        },
      ]
    : [];

  const copy = await getCopyOverrides("aprobada");
  const result = await sendEmail({
    to: email,
    subject: fill(copyFor("aprobada", copy, locale).subject, { viaje: elViaje }),
    react: SolicitudAprobada({
      copy,
      locale,
      moneda: trip?.currency,
      // Solo el primer nombre: el formulario pide nombre completo y "Hola María
      // Fernanda Gómez" suena a carta del banco.
      nombre: nombre.split(" ")[0],
      viaje: tuViaje,
      fechas: trip ? emailTripDates(tuViaje, trip.start_date, trip.end_date, locale) : "",
      // A la pantalla de estado y no a la página del viaje: es donde están las
      // instrucciones de pago y el formulario del comprobante.
      url: `${siteUrl}${locale === "en" ? "/en" : ""}/viajes/${tripId}/solicitar`,
      medios: [...tarjeta, ...medios],
      total: finalPrice(trip?.price ?? 0, descuento),
      // Con un descuento grande la seña puede quedar a la par del total: ahí no hay
      // dos opciones que ofrecer.
      sena:
        trip?.deposit_amount &&
        trip.deposit_amount < finalPrice(trip.price, descuento)
          ? trip.deposit_amount
          : null,
    }),
  });

  if (result.ok) return;

  // El fallo va a la casilla del panel y no solo a `console.error`: los logs de
  // Vercel se vencen a las 24hs y nadie los mira. Si el mail no salió, alguien
  // tiene que escribirle a la persona a mano, y para eso hay que enterarse.
  await createAdminNotification({
    kind: "email_failed",
    title: `No se pudo avisarle a ${nombre} que fue aprobada`,
    body:
      result.reason === "not_configured"
        ? `Resend todavía no está configurado (falta RESEND_API_KEY). Escríbele a ${email} a mano.`
        : `Resend rechazó el envío a ${email}: ${result.error ?? "sin detalle"}.`,
    href: `/admin/solicitudes/${id}`,
  });
}

async function notifyRejected({
  id,
  nombre,
  email,
  trip,
  locale = "es",
}: {
  id: string;
  nombre: string;
  email: string;
  locale?: "es" | "en";
  trip: { title: string; title_en?: string | null; start_date: string; end_date: string } | null;
}) {
  const titulo = trip ? localized(locale, trip.title, trip.title_en) : null;
  const elViaje = titulo ?? (locale === "en" ? "the trip" : "el viaje");
  const tuViaje = titulo ?? (locale === "en" ? "your trip" : "tu viaje");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmic-eagle.vercel.app";

  const copy = await getCopyOverrides("rechazada");
  const result = await sendEmail({
    to: email,
    subject: fill(copyFor("rechazada", copy, locale).subject, { viaje: elViaje }),
    react: SolicitudRechazada({
      copy,
      locale,
      nombre: nombre.split(" ")[0],
      viaje: elViaje,
      // Al calendario y no al viaje que se rechazó: mandarla de vuelta a la
      // página de la que la acabamos de dejar afuera no tiene sentido.
      url: `${siteUrl}/viajes`,
    }),
  });

  if (result.ok) return;

  await createAdminNotification({
    kind: "email_failed",
    title: `No se pudo avisarle a ${nombre} que su solicitud no fue aprobada`,
    body:
      result.reason === "not_configured"
        ? `Resend todavía no está configurado (falta RESEND_API_KEY). Escríbele a ${email} a mano.`
        : `Resend rechazó el envío a ${email}: ${result.error ?? "sin detalle"}.`,
    href: `/admin/solicitudes/${id}`,
  });
}

async function notifyConversation({
  id,
  nombre,
  email,
  trip,
  locale = "es",
}: {
  id: string;
  nombre: string;
  email: string;
  locale?: "es" | "en";
  trip: { title: string; title_en?: string | null; start_date: string; end_date: string } | null;
}) {
  const titulo = trip ? localized(locale, trip.title, trip.title_en) : null;
  const elViaje = titulo ?? (locale === "en" ? "the trip" : "el viaje");
  const tuViaje = titulo ?? (locale === "en" ? "your trip" : "tu viaje");
  const copy = await getCopyOverrides("conversemos");
  const result = await sendEmail({
    to: email,
    subject: fill(copyFor("conversemos", copy, locale).subject, { viaje: elViaje }),
    react: SolicitudConversemos({
      copy,
      locale,
      nombre: nombre.split(" ")[0],
      viaje: elViaje,
    }),
  });

  if (result.ok) return;

  // Este fallo es el mas caro de los tres: la persona quedo en un estado que le
  // dice "te vamos a escribir" y el mail que se lo explica no salio. Sin este
  // aviso, nadie se entera.
  await createAdminNotification({
    kind: "email_failed",
    title: `No se pudo invitar a ${nombre} a conversar sobre su solicitud`,
    body:
      result.reason === "not_configured"
        ? `Resend todavía no está configurado (falta RESEND_API_KEY). Escríbele a ${email} a mano: su solicitud quedó esperando esa conversación.`
        : `Resend rechazó el envío a ${email}: ${result.error ?? "sin detalle"}.`,
    href: `/admin/solicitudes/${id}`,
  });
}

async function notifyPaid({
  id,
  nombre,
  email,
  tripId,
  trip,
  sinCargo,
  esSena,
  saldoCompletado,
  montoPagado,
  saldo,
  esPrimeriza,
  locale = "es",
}: {
  id: string;
  nombre: string;
  email: string;
  locale?: "es" | "en";
  tripId: string;
  trip: {
    title: string;
    title_en?: string | null;
    start_date: string;
    end_date: string;
    currency: string;
    type?: string | null;
    start_time?: string | null;
    end_time?: string | null;
    city?: string | null;
    country?: string | null;
  } | null;
  sinCargo: boolean;
  esSena: boolean;
  saldoCompletado: boolean;
  montoPagado: number;
  saldo: number;
  esPrimeriza: boolean;
}) {
  const titulo = trip ? localized(locale, trip.title, trip.title_en) : null;
  const elViaje = titulo ?? (locale === "en" ? "the trip" : "el viaje");
  const tuViaje = titulo ?? (locale === "en" ? "your trip" : "tu viaje");
  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmic-eagle.vercel.app";

  // El formulario extenso puede estar ya cargado si el pago se marca dos veces,
  // o si se corrigió un `waived` puesto de más: en ese caso el CTA no debe
  // mandarla de nuevo a un formulario que no la va a dejar entrar.
  const { data: healthForm } = await supabase
    .from("health_form_first_time")
    .select("id")
    .eq("application_id", id)
    .maybeSingle();

  const necesitaSalud = esPrimeriza && !healthForm;

  const copy = await getCopyOverrides("pago");
  const subjects = copyFor("pago", copy, locale);
  const result = await sendEmail({
    to: email,
    subject: fill(
      esSena
        ? subjects.subject_sena
        : saldoCompletado
          ? subjects.subject_completo
          : subjects.subject_pagado,
      { viaje: elViaje }
    ),
    react: PagoRegistrado({
      copy,
      locale,
      moneda: trip?.currency,
      nombre: nombre.split(" ")[0],
      viaje: tuViaje,
      fechas: trip ? emailTripDates(tuViaje, trip.start_date, trip.end_date, locale) : "",
      sinCargo,
      esSena,
      saldoCompletado,
      montoPagado,
      saldo,
      necesitaSalud,
      url: necesitaSalud
        ? `${siteUrl}/viajes/${tripId}/salud`
        : `${siteUrl}/viajes/${tripId}`,
      // "Agregar al calendario" (punto 12 del feedback, 09/12): este es el
      // mail que confirma el cupo, así que es donde va.
      calendario: trip
        ? {
            google: googleCalendarUrl(
              {
                id: tripId,
                title: titulo ?? trip.title,
                type: trip.type ?? null,
                start_date: trip.start_date,
                end_date: trip.end_date,
                start_time: trip.start_time ?? null,
                end_time: trip.end_time ?? null,
                city: trip.city ?? null,
                country: trip.country ?? null,
              },
              locale
            ),
            ics: icsUrl(tripId, locale),
          }
        : null,
    }),
  });

  if (result.ok) return;

  await createAdminNotification({
    kind: "email_failed",
    title: `No se pudo avisarle a ${nombre} que registramos su pago`,
    body:
      result.reason === "not_configured"
        ? `Resend todavía no está configurado (falta RESEND_API_KEY). Escríbele a ${email} a mano${necesitaSalud ? " para que complete el formulario de salud" : ""}.`
        : `Resend rechazó el envío a ${email}: ${result.error ?? "sin detalle"}.`,
    href: `/admin/solicitudes/${id}`,
  });
}
