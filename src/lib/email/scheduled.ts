import "server-only";
import { finalPrice } from "@/lib/discounts";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "./resend";
import { getAllCopyOverrides } from "./copy-store";
import { copyFor, fill } from "./templates";
import { MAX_SENDS_PER_RUN, SCHEDULE, SEND_INTERVAL_MS } from "./schedule-config";
import { RecordatorioSaldo } from "@/emails/RecordatorioSaldo";
import { FormulariosPendientes } from "@/emails/FormulariosPendientes";
import { RecordatorioEvento } from "@/emails/RecordatorioEvento";
import { REMINDER_KIND, reminderDue, type ReminderRow, type ReminderSlot } from "./reminders";
import { DatosFinales } from "@/emails/DatosFinales";
import { EncuestaExperiencia } from "@/emails/EncuestaExperiencia";
import { randomBytes } from "node:crypto";
import { formatTripHours } from "@/lib/trip-fields";
import { formatDateRangeCompact, emailTripDates } from "@/lib/format";
import { localized } from "@/lib/localized";
import type { Enums } from "@/lib/supabase/types";

/**
 * El barrido de correos programados. Lo llama el cron diario
 * (`src/app/api/cron/emails/route.ts`) y no hay otro consumidor.
 *
 * Es el motor que faltaba: hasta hoy **todos** los mails de la app salian de un
 * server action, o sea que siempre habia alguien apretando un boton. Los correos
 * [3B], [4A], [6], [7], [8] y [9] del documento de Sofia no tienen boton — los
 * dispara el calendario— y por eso ninguno existia.
 *
 * Como no hay accion humana, tampoco hay "estado anterior" que releer para no
 * remandar, que es el truco de `reviewApplication` y `markPayment`. Ese papel lo
 * cumple `scheduled_email_log`: una fila por (solicitud, tipo), con indice
 * unico.
 *
 * ## Por que corre con la service role key
 *
 * El cron no tiene sesion. Con `anon`, la RLS de `applications` no le muestra
 * una sola fila, y no existe forma de "loguear" a un proceso sin prestarle las
 * credenciales de una persona. Ver `src/lib/supabase/admin.ts`.
 *
 * ## Los correos que faltan
 *
 * `preparation` e `integration` ya son valores del enum y tienen su plazo en
 * `schedule-config.ts`, pero **no se mandan**: necesitan contenido que todavia
 * no existe (la ruta `/preparacion` y el material de integracion). Agregarlos
 * es escribir una regla mas en `dueEmails()` y su template; el motor no se
 * toca. `feedback` ([9]) sale desde el 16/12 con la encuesta de la
 * organizacion; `final_details` ([7]) desde el 03/09.
 */

type Kind = Enums<"scheduled_email_kind">;

export type ScheduledEmailRun = {
  /** Cuantos correos salieron de verdad. */
  sent: number;
  /** Resend rechazo el envio. Queda anotado en la casilla del panel. */
  failed: number;
  /**
   * Correspondian pero Resend todavia no esta configurado. **No se registran**:
   * el dia que se verifique el dominio tienen que salir, no aparecer como ya
   * enviados. Es el estado del proyecto hoy mismo.
   */
  skipped: number;
  /** Quedaron para la corrida siguiente por el tope por corrida. */
  deferred: number;
};

/** Postgres `date` es "YYYY-MM-DD" y hay que leerlo en UTC o se corre un dia. */
function parseDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`);
}

function todayUTC() {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
}

function daysBetween(from: Date, to: Date) {
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

/** "12 de octubre". Sin año: siempre es una fecha de las proximas semanas. */
function formatDeadline(date: Date, locale: "es" | "en" = "es") {
  return date.toLocaleDateString(locale === "en" ? "en-US" : "es-CL", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

type Candidate = {
  id: string;
  full_name: string;
  email: string;
  locale: string;
  trip_id: string;
  previous_ceremonies: number;
  payment_status: Enums<"payment_status">;
  amount_paid: number;
  paid_at: string | null;
  discount_amount: number;
  trips: {
    title: string;
    title_en: string | null;
    start_date: string;
    end_date: string;
    price: number;
    currency: string;
    status: Enums<"trip_status">;
    address: string | null;
    arrival_notes: string | null;
    packing_list: string | null;
    start_time: string | null;
    end_time: string | null;
  } | null;
  /**
   * **Objeto o `null`, no un arreglo.** La FK es one-to-one (indice unico sobre
   * `application_id`) y PostgREST devuelve el hijo suelto; tratarlo como lista
   * revienta con "Cannot read properties of null". El log de al lado si es un
   * arreglo, porque su unico es compuesto (solicitud + tipo).
   */
  health_form_first_time: { id: string } | null;
  consents: { id: string } | null;
  scheduled_email_log: { kind: Kind }[] | null;
};

type Pending = {
  applicationId: string;
  kind: Kind;
  to: string;
  subject: string;
  react: React.ReactNode;
  /**
   * [9] La invitacion a la encuesta: se escribe en `survey_invites` justo antes
   * de mandar, porque el link del correo ya lleva el token.
   */
  invite?: { tripId: string; token: string; locale: "es" | "en" };
};

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmic-eagle.vercel.app";

/**
 * Que correos le corresponden hoy a una solicitud.
 *
 * Devuelve varios porque nada impide que dos caigan el mismo dia (alguien que
 * paga la sena tarde y ademas no completo el formulario). El tope por corrida y
 * el registro se aplican despues, iguales para todos.
 */
function dueEmails(
  app: Candidate,
  today: Date,
  copies: Record<string, Record<string, string>>,
  reminders: ReminderRow[]
): Pending[] {
  const trip = app.trips;
  if (!trip) return [];

  // Un borrador no le manda correos a nadie: la RLS de `trips` deja leerlos y el
  // filtro de borradores se hace siempre del lado del codigo (ver CLAUDE.md).
  if (trip.status === "draft") return [];

  const start = parseDate(trip.start_date);
  const daysUntilStart = daysBetween(today, start);

  const yaEnviado = new Set((app.scheduled_email_log ?? []).map((r) => r.kind));
  const nombre = app.full_name.split(" ")[0];
  // Idioma de la persona (`applications.locale`): texto, fechas, nombre del
  // viaje y links salen en ese idioma.
  const locale: "es" | "en" = app.locale === "en" ? "en" : "es";
  const prefix = locale === "en" ? "/en" : "";
  const titulo = localized(locale, trip.title, trip.title_en);
  // `fechas` va entre paréntesis junto al nombre: vacía si el nombre ya trae
  // la fecha. `cuando` (Datos finales) la dice sola, así que va siempre.
  const rango = formatDateRangeCompact(trip.start_date, trip.end_date, locale);
  const fechas = emailTripDates(titulo, trip.start_date, trip.end_date, locale);
  const due: Pending[] = [];

  const pago =
    app.payment_status === "paid" ||
    app.payment_status === "deposit_paid" ||
    app.payment_status === "waived";

  // ---------------------------------------------------------------------
  // [9] Encuesta de experiencia (pedido de la organizacion del 16/12)
  //
  // La unica regla posterior al viaje. Le llega a quien tenia el cupo
  // reservado, `FEEDBACK_DAYS` despues del ultimo dia y dentro de una ventana
  // corta (ver `FEEDBACK_WINDOW_DAYS`).
  // ---------------------------------------------------------------------
  const daysSinceEnd = daysBetween(parseDate(trip.end_date), today);
  if (daysSinceEnd > 0) {
    if (
      !yaEnviado.has("feedback") &&
      pago &&
      daysSinceEnd >= SCHEDULE.FEEDBACK_DAYS &&
      daysSinceEnd <= SCHEDULE.FEEDBACK_DAYS + SCHEDULE.FEEDBACK_WINDOW_DAYS
    ) {
      const token = randomBytes(24).toString("base64url");
      const ruta = locale === "en" ? "/en/survey" : "/encuesta";
      due.push({
        applicationId: app.id,
        kind: "feedback",
        to: app.email,
        subject: fill(copyFor("encuesta", copies.encuesta, locale).subject, { viaje: titulo, nombre }),
        react: EncuestaExperiencia({
          locale,
          copy: copies.encuesta,
          nombre,
          viaje: titulo,
          url: `${SITE_URL}${ruta}/${token}`,
        }),
        invite: { tripId: app.trip_id, token, locale },
      });
    }
    return due;
  }

  // Los correos de aca abajo son todos previos al viaje: con el viaje ya
  // empezado no tienen sentido.
  if (daysUntilStart < 0) return due;

  // ---------------------------------------------------------------------
  // Recordatorios antes del evento (10 y 2 días por defecto, configurables en
  // /admin/recordatorios). Van PRIMERO: son los únicos con una fecha dura y, como
  // sale un correo programado por persona y por corrida, el que se posterga
  // tiene que ser uno con margen. Le llegan a toda solicitud aprobada.
  // ---------------------------------------------------------------------
  for (const r of reminders) {
    const kind = REMINDER_KIND[r.slot as ReminderSlot];
    if (!kind || !r.enabled || yaEnviado.has(kind)) continue;
    if (!reminderDue(daysUntilStart, r.days_before)) continue;

    // Los recordatorios usan {fechas} en una frase propia, no entre paréntesis
    // junto al nombre: ahí va siempre el rango.
    const vars = { nombre, viaje: titulo, fechas: rango, dias: daysUntilStart };
    // El texto sale en el idioma de la persona; si en inglés no está cargado,
    // cae al castellano (mejor un recordatorio en otro idioma que ninguno).
    const en = locale === "en" && r.subject_en?.trim() && r.body_en?.trim();
    const subject = en ? r.subject_en! : r.subject;
    due.push({
      applicationId: app.id,
      kind,
      to: app.email,
      subject: fill(subject, vars),
      react: RecordatorioEvento({
        // 15, dos días antes: el botón lleva a la llegada.
        button:
          r.slot === 2
            ? en
              ? "View arrival details"
              : "Ver detalles de llegada"
            : undefined,
        vars,
        subject,
        body: en ? r.body_en! : r.body,
        locale: en ? "en" : "es",
        url: `${SITE_URL}${prefix}/cuenta`,
      }),
    });
  }

  // ---------------------------------------------------------------------
  // [7] Datos finales
  //
  // Va primero de las tres: es la unica con una fecha dura detras (el viaje
  // empieza), y como sale un correo programado por corrida, el que se posterga
  // tiene que ser el que puede esperar un dia.
  // ---------------------------------------------------------------------
  if (
    !yaEnviado.has("final_details") &&
    pago &&
    daysUntilStart <= SCHEDULE.FINAL_DETAILS_DAYS &&
    // Sin direccion ni lista no hay datos que dar, y un correo que promete
    // "aca van los datos" y no trae ninguno es peor que no escribir.
    (trip.address || trip.packing_list)
  ) {
    const hora = formatTripHours(trip.start_time, trip.end_time);

    due.push({
      applicationId: app.id,
      kind: "final_details",
      to: app.email,
      subject: fill(copyFor("datos", copies.datos, locale).subject, { viaje: titulo }),
      react: DatosFinales({
        locale,
        copy: copies.datos,
        nombre,
        viaje: titulo,
        cuando: hora ? `${rango}, de ${hora}` : rango,
        donde: trip.address,
        queLlevar: trip.packing_list,
        llegadas: trip.arrival_notes,
        url: `${SITE_URL}${prefix}/viajes/${app.trip_id}/solicitar`,
      }),
    });
  }

  // ---------------------------------------------------------------------
  // [3B] Recordatorio de saldo
  // ---------------------------------------------------------------------
  const saldo = Math.max(0, finalPrice(trip.price, app.discount_amount) - app.amount_paid);
  const diasDesdePago = app.paid_at
    ? daysBetween(parseDate(app.paid_at.slice(0, 10)), today)
    : 0;

  if (
    !yaEnviado.has("payment_reminder") &&
    app.payment_status === "deposit_paid" &&
    saldo > 0 &&
    // La ventana arranca en el vencimiento menos el aviso previo. Quien entra en
    // este estado mas tarde que eso lo recibe en la corrida siguiente, no nunca.
    daysUntilStart <=
      SCHEDULE.BALANCE_DUE_DAYS + SCHEDULE.BALANCE_REMINDER_LEAD_DAYS &&
    diasDesdePago >= SCHEDULE.MIN_DAYS_AFTER_PAYMENT
  ) {
    const limite = new Date(start);
    limite.setUTCDate(limite.getUTCDate() - SCHEDULE.BALANCE_DUE_DAYS);

    due.push({
      applicationId: app.id,
      kind: "payment_reminder",
      to: app.email,
      subject: fill(copyFor("saldo", copies.saldo, locale).subject, { viaje: titulo }),
      react: RecordatorioSaldo({
        locale,
        copy: copies.saldo,
        moneda: trip.currency,
        nombre,
        viaje: titulo,
        fechas,
        saldo,
        // Si el corte ya paso —una Sesion reservada sobre la fecha— el mail sale
        // sin nombrarlo. Ver el comentario del template.
        fechaLimite: limite > today ? formatDeadline(limite, locale) : null,
        url: `${SITE_URL}${prefix}/viajes/${app.trip_id}/solicitar`,
      }),
    });
  }

  // ---------------------------------------------------------------------
  // [4A] Formularios pendientes
  // ---------------------------------------------------------------------
  // Solo las primerizas tienen etapa 2: no existe `health_form_returning`. El
  // consentimiento, en cambio, lo firma todo el mundo.
  const faltaSalud =
    app.previous_ceremonies === 0 && !app.health_form_first_time;
  const faltaConsentimiento = !app.consents;

  if (
    !yaEnviado.has("forms_pending") &&
    pago &&
    (faltaSalud || faltaConsentimiento) &&
    diasDesdePago >= SCHEDULE.FORMS_GRACE_DAYS
  ) {
    due.push({
      applicationId: app.id,
      kind: "forms_pending",
      to: app.email,
      subject: fill(
        copyFor("formularios", copies.formularios, locale)[
          faltaSalud ? "subject" : "subject_consent"
        ],
        { viaje: titulo }
      ),
      react: FormulariosPendientes({
        locale,
        copy: copies.formularios,
        nombre,
        viaje: titulo,
        falta: !faltaSalud
          ? "consentimiento"
          : faltaConsentimiento
            ? "ambos"
            : "salud",
        // El link va al paso que corresponde; el de salud, cuando falta,
        // siempre va primero.
        url: `${SITE_URL}${prefix}/viajes/${app.trip_id}/${faltaSalud ? "salud" : "consentimiento"}`,
      }),
    });
  }

  return due;
}

export async function runScheduledEmails(): Promise<
  ScheduledEmailRun & { ok: boolean; error?: string }
> {
  const supabase = createAdminClient();

  if (!supabase) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY sin configurar",
      sent: 0,
      failed: 0,
      skipped: 0,
      deferred: 0,
    };
  }

  const today = todayUTC();
  const feedbackCutoff = new Date(today);
  feedbackCutoff.setUTCDate(
    feedbackCutoff.getUTCDate() - SCHEDULE.FEEDBACK_DAYS - SCHEDULE.FEEDBACK_WINDOW_DAYS
  );

  // Una sola consulta con los hijos que hacen falta para decidir: el formulario
  // de salud (si llego) y el registro de lo ya enviado. Traer el log aca evita
  // una segunda vuelta por solicitud.
  const { data, error } = await supabase
    .from("applications")
    .select(
      `id, full_name, email, locale, trip_id, previous_ceremonies, payment_status,
       amount_paid, discount_amount, paid_at,
       trips!inner (title, title_en, start_date, end_date, price, currency, status,
                    address, arrival_notes, packing_list, start_time, end_time),
       health_form_first_time (id),
       consents (id),
       scheduled_email_log (kind)`
    )
    .eq("status", "approved")
    // `!inner` no es decorativo: sin el, un filtro sobre una tabla embebida no
    // descarta la fila padre y el `.gte` de abajo no filtra nada.
    // El resto de las condiciones se resuelve en JS: son decenas de filas, y las
    // reglas mezclan fechas derivadas con hijos, que en SQL serian tres vistas.
    // Hasta donde mira para atras lo decide la encuesta [9], la unica regla
    // posterior al viaje. Las previas se cortan en `dueEmails`.
    .gte("trips.end_date", feedbackCutoff.toISOString().slice(0, 10));

  if (error) {
    return {
      ok: false,
      error: error.message,
      sent: 0,
      failed: 0,
      skipped: 0,
      deferred: 0,
    };
  }

  // **Un correo programado por persona y por corrida.** `dueEmails` puede
  // devolver dos el mismo dia —quien pago la sena tarde y ademas no completo el
  // formulario cae en las dos reglas— y recibir dos correos automaticos juntos
  // se lee como un sistema descontrolado. El que queda sale en la corrida
  // siguiente, porque el barrido es idempotente. El orden de `dueEmails` decide
  // cual gana: primero el saldo, que es el que tiene fecha.
  const copies = await getAllCopyOverrides(supabase);
  const { data: reminders } = await supabase
    .from("event_reminders")
    .select("slot, enabled, days_before, subject, body, subject_en, body_en");
  const pending = (data as unknown as Candidate[]).flatMap(
    (app) => dueEmails(app, today, copies, reminders ?? []).slice(0, 1)
  );

  const run: ScheduledEmailRun = {
    sent: 0,
    failed: 0,
    skipped: 0,
    deferred: Math.max(0, pending.length - MAX_SENDS_PER_RUN),
  };

  for (const [index, mail] of pending.slice(0, MAX_SENDS_PER_RUN).entries()) {
    // Secuencial y espaciado: Resend corta a ~2 pedidos por segundo.
    if (index > 0) await new Promise((r) => setTimeout(r, SEND_INTERVAL_MS));

    // [9] La invitacion va antes que el correo: un link que llega sin su fila
    // daria 404. Si un envio anterior no salio (Resend sin configurar), el
    // upsert le cambia el token y el link viejo, que nadie recibio, muere.
    if (mail.invite) {
      const { error: inviteError } = await supabase.from("survey_invites").upsert(
        {
          application_id: mail.applicationId,
          trip_id: mail.invite.tripId,
          token: mail.invite.token,
          locale: mail.invite.locale,
        },
        { onConflict: "application_id" }
      );
      if (inviteError) {
        // Sin fila en el log: se reintenta en la corrida siguiente.
        console.error(`[cron/emails] invitacion a la encuesta: ${inviteError.message}`);
        run.failed += 1;
        continue;
      }
    }

    const result = await sendEmail({
      to: mail.to,
      subject: mail.subject,
      react: mail.react,
    });

    // Sin API key no se registra nada. Es la diferencia entre "este mail fallo"
    // y "el sistema todavia no esta encendido": si dejara la fila, el dia que se
    // verifique el dominio en Resend estos envios ya estarian dados por hechos.
    if (!result.ok && result.reason === "not_configured") {
      run.skipped += 1;
      continue;
    }

    await supabase.from("scheduled_email_log").insert({
      application_id: mail.applicationId,
      kind: mail.kind,
      ok: result.ok,
      error: result.ok ? null : (result.error ?? "sin detalle"),
    });

    if (result.ok) {
      run.sent += 1;
      continue;
    }

    run.failed += 1;

    // Un fallo real no se reintenta: queda la fila con `ok = false` y el aviso en
    // la casilla del panel, para que alguien escriba a mano. Reintentar todos los
    // dias repetiria el mismo aviso hasta que alguien lo mire.
    await supabase.from("admin_notifications").insert({
      kind: "email_failed",
      title: `No salió el correo programado para ${mail.to}`,
      body: `Resend rechazó "${mail.subject}": ${result.error ?? "sin detalle"}. No se reintenta: escríbele a mano.`,
      href: `/admin/solicitudes/${mail.applicationId}`,
    });
  }

  return { ok: true, ...run };
}
