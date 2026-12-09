import { notFound } from "next/navigation";
import { finalPrice } from "@/lib/discounts";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ReviewButtons } from "../ReviewButtons";
import { PaymentControls } from "../PaymentControls";
import { PaymentProofList } from "../PaymentProofList";
import { GrantAccessPanel } from "../GrantAccessPanel";
import { AnswerList } from "../../AnswerList";
import {
  SCREENING_FIELDS,
  HEALTH_FIELDS,
  answersFor,
  type FieldSpec,
} from "@/lib/health-history";

const STATUS_LABEL: Record<string, string> = {
  pending_review: "Pendiente",
  needs_conversation: "Conversemos",
  approved: "Aprobada",
  rejected: "Rechazada",
  expired: "Expirada",
};

const PAYMENT_LABEL: Record<string, string> = {
  pending: "Sin pagar",
  deposit_paid: "Reserva pagada",
  paid: "Pagado",
  waived: "Sin cargo",
};

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="py-3 border-b border-outline-variant/40 last:border-0">
      <p className="text-xs text-on-surface-variant tracking-[0.02em] mb-1">{label}</p>
      <p className="text-on-surface">{value || "—"}</p>
    </div>
  );
}

export default async function SolicitudDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: application } = await supabase
    .from("applications")
    .select(
      "*, trips(title, start_date, end_date, price, currency, deposit_amount), health_form_first_time(*), consents(*)"
    )
    .eq("id", id)
    .single();

  if (!application) notFound();

  const isOwnApplication = application.user_id === user?.id;

  // La habilitacion a los contenidos vive en `content_grants` y no en la
  // solicitud: una persona la conserva entre viajes, y puede tenerla sin haber
  // pasado por la plataforma (los recurrentes de Google Forms).
  const { data: grant } = await supabase
    .from("content_grants")
    .select("id, granted_at, note")
    .eq("user_id", application.user_id)
    .is("revoked_at", null)
    .order("granted_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  // La relación es uno a uno, pero PostgREST la devuelve como array salvo que
  // el tipo generado diga lo contrario.
  const health = Array.isArray(application.health_form_first_time)
    ? application.health_form_first_time[0]
    : application.health_form_first_time;
  const consent = Array.isArray(application.consents)
    ? application.consents[0]
    : application.consents;

  // Primeriza es la que declaró cero ceremonias previas: el mismo criterio de la
  // vista `my_applications` y del correo del pago, y el único que decide si el
  // formulario extenso le corresponde o no.
  const esPrimeriza = application.previous_ceremonies === 0;

  // Espejo de la regla de los triggers `private.notify_new_application`
  // (migración 20260819194408, las 3 preguntas de Sofía) y
  // `private.notify_health_form` (20260819180444). Si cambia una, cambia la
  // otra: es la misma regla escrita dos veces porque una corre en Postgres y la
  // otra en React. Marcar NO es rechazar: el encuadre del filtro es
  // informativo, Estela lee todas.
  //
  // Las dos etapas SE SUMAN, no se pisan. Antes esto era un ternario —si había
  // formulario de salud, se miraban sólo sus banderas— y un formulario extenso
  // sin nada marcado hacía desaparecer el aviso del filtro inicial aunque la
  // persona hubiera declarado ahí una enfermedad grave o medicación en curso.
  // Los dos triggers también disparan por separado, uno por etapa: juntarlas acá
  // es lo que mantiene el espejo.
  const banderasFiltro = flaggedLabels(SCREENING_FIELDS, application);
  const banderasSalud = flaggedLabels(HEALTH_FIELDS, health);
  const needsManualReview = banderasFiltro.length > 0 || banderasSalud.length > 0;

  return (
    <div className="max-w-3xl">
      <Link
        href="/admin/solicitudes"
        className="text-sm text-on-surface-variant hover:text-primary-fixed-dim transition-colors mb-6 inline-block"
      >
        ← Volver a solicitudes
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
        <h1 className="font-display text-2xl sm:text-3xl text-primary-fixed-dim break-words">
          {application.full_name}
        </h1>
        <span className="shrink-0 px-3 py-1 rounded-full text-[10px] uppercase font-bold tracking-widest border bg-primary-container/10 text-primary-fixed-dim border-primary-fixed-dim/30">
          {STATUS_LABEL[application.status] ?? application.status}
        </span>
      </div>
      <p className="text-on-surface-variant mb-8">
        {application.trips?.title ?? "Viaje no encontrado"} ·{" "}
        {application.previous_ceremonies === 0
          ? "Primera vez"
          : `${application.previous_ceremonies} ceremonias previas`}{" "}
        · Pago: {PAYMENT_LABEL[application.payment_status] ?? application.payment_status}
      </p>

      {needsManualReview && (
        <div className="glass-card border-error/40 rounded-xl px-5 py-4 mb-6">
          <p className="text-error text-sm font-medium">
            Requiere revisión manual obligatoria.
          </p>
          {/* Cada bandera dice de qué etapa viene: no es lo mismo lo que se
              declaró en el filtro corto, antes de aprobar, que lo que apareció
              en el formulario extenso, cuando el cupo ya está pagado. */}
          <ul className="mt-2 flex flex-col gap-1 text-sm text-on-surface">
            {banderasFiltro.map((label) => (
              <li key={`filtro-${label}`}>
                <span className="text-on-surface-variant">Filtro inicial:</span>{" "}
                {label}
              </li>
            ))}
            {banderasSalud.map((label) => (
              <li key={`salud-${label}`}>
                <span className="text-on-surface-variant">
                  Formulario de salud:
                </span>{" "}
                {label}
              </li>
            ))}
          </ul>
          {/* La salida prevista para este caso no es rechazar: es el correo [2A]
              de Sofía (docs/COMUNICACIONES.md). Hasta que existió "Conversemos"
              este aviso no ofrecía ningún camino intermedio. */}
          <p className="mt-2 text-sm text-on-surface-variant">
            Si hace falta hablarlo antes de decidir, «Conversemos» le avisa a la
            persona y deja la solicitud abierta.
          </p>
        </div>
      )}

      <div className="glass-card rounded-2xl p-6 md:p-8 mb-6">
        <h2 className="font-display text-xl text-primary-fixed-dim mb-2">Revisión</h2>
        {isOwnApplication ? (
          <p className="text-on-surface-variant text-sm">
            Esta es tu propia solicitud — no puedes aprobarla ni rechazarla.
            Pídele a otro admin que la revise.
          </p>
        ) : (
          <ReviewButtons
            id={id}
            currentStatus={application.status}
            fullName={application.full_name}
          />
        )}
      </div>

      {/* Orden pedido por Sofía (reunión del 20/09): primero la ficha completa
          del postulante, después con qué pagó, y recién ahí la salud y el
          consentimiento. "Revisión" queda arriba de todo porque es la acción,
          no un dato de la ficha; "Acceso a contenidos" queda al final porque es
          una consecuencia de aprobar, no algo que se consulte para decidir. */}
      <div className="glass-card rounded-2xl p-6 md:p-8 mb-6">
        <h2 className="font-display text-xl text-primary-fixed-dim mb-2">
          Filtro inicial
        </h2>
        <AnswerList answers={answersFor(SCREENING_FIELDS, application, null)}>
          <Field
            label="Enviada"
            value={new Date(application.created_at).toLocaleString("es-CL")}
          />
          {application.reviewed_at && (
            <Field
              label="Revisada"
              value={new Date(application.reviewed_at).toLocaleString("es-CL")}
            />
          )}
        </AnswerList>
      </div>

      <div className="glass-card rounded-2xl p-6 md:p-8 mb-6">
        <h2 className="font-display text-xl text-primary-fixed-dim mb-4">Pago</h2>
        {/* El comprobante primero: la decisión de marcar pagado se toma
            mirándolo, no al revés. */}
        <PaymentProofList applicationId={id} />
        <PaymentControls
          id={id}
          currentStatus={application.payment_status}
          currentReference={application.payment_reference}
          amountPaid={application.amount_paid}
          price={finalPrice(application.trips?.price ?? 0, application.discount_amount)}
          discount={application.discount_amount}
          currency={application.trips?.currency ?? "USD"}
          depositAmount={application.trips?.deposit_amount ?? null}
        />
      </div>

      <div className="glass-card rounded-2xl p-6 md:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
          <h2 className="font-display text-xl text-primary-fixed-dim">
            Formulario de salud
          </h2>
          <Link
            href={`/admin/crm/${application.user_id}`}
            className="text-xs text-on-surface-variant hover:text-primary-fixed-dim transition-colors"
          >
            Ver el historial de esta persona →
          </Link>
        </div>

        {!health ? (
          // El formulario extenso lo llenan sólo las primerizas: /viajes/[id]/salud
          // exige `is_first_time`, o sea cero ceremonias previas (mismo criterio
          // que la vista `my_applications` y que el correo del pago). A una
          // recurrente este recuadro le decía "todavía no lo completó" y dejaba
          // a Estela esperando algo que nunca iba a llegar. El paso que sí le
          // corresponde es el consentimiento, igual que se lo dice `nextStep` en
          // la pantalla de la persona.
          esPrimeriza ? (
            <p className="text-on-surface-variant text-sm">
              Todavía no lo completó. Lo puede cargar después de que la solicitud
              esté aprobada y el pago registrado.
            </p>
          ) : (
            <p className="text-on-surface-variant text-sm">
              No le corresponde: el formulario extenso es sólo para quienes
              vienen por primera vez, y esta persona ya tiene ceremonias previas.
              Lo que sí se le pide después del pago es el consentimiento. Su
              historial de salud está en el filtro inicial de acá arriba y en la
              ficha de la persona.
            </p>
          )
        ) : (
          <>
            <AnswerList answers={answersFor(HEALTH_FIELDS, health, null)}>
              <Field
                label="Enviado"
                value={new Date(health.created_at).toLocaleString("es-CL")}
              />
            </AnswerList>
          </>
        )}
      </div>

      {/* El consentimiento es de sólo lectura, y no por diseño de pantalla: la
          migración 20260905160000 le revocó UPDATE y DELETE a `authenticated`,
          que incluye al admin. Un registro firmado no se edita; si hay que
          corregirlo, se vuelve a firmar. */}
      <div className="glass-card rounded-2xl p-6 md:p-8 mt-6">
        <h2 className="font-display text-xl text-primary-fixed-dim mb-2">
          Consentimiento informado
        </h2>

        {!consent ? (
          <p className="text-on-surface-variant text-sm">
            {/* Mismo cuidado que arriba: a la recurrente no le precede ningún
                formulario de salud, así que nombrarlo la manda a buscar un paso
                que no existe. */}
            Todavía no lo firmó. Se abre{" "}
            {esPrimeriza
              ? "después del formulario de salud."
              : "en cuanto el pago está registrado."}
          </p>
        ) : (
          <dl className="flex flex-col gap-4">
            <div>
              <dt className="text-xs uppercase tracking-widest text-on-surface-variant mb-1">
                Firma digital
              </dt>
              <dd className="font-display text-lg text-on-surface">
                {consent.digital_signature}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-widest text-on-surface-variant mb-1">
                Firmado
              </dt>
              <dd className="text-sm text-on-surface">
                {new Date(consent.created_at).toLocaleString("es-CL")} · versión
                del texto {consent.consent_version}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-widest text-on-surface-variant mb-1">
                Confirmaciones
              </dt>
              {/* Se listan las etiquetas GUARDADAS y no las del código: si la
                  clienta cambia el texto, esta pantalla tiene que seguir
                  mostrando lo que esa persona aceptó. */}
              <dd className="flex flex-col gap-1.5 text-sm text-on-surface">
                {confirmationLabels(consent.confirmations).map((label) => (
                  <span key={label}>✓ {label}</span>
                ))}
              </dd>
            </div>
          </dl>
        )}
      </div>

      <div className="glass-card rounded-2xl p-6 md:p-8 mt-6">
        <h2 className="font-display text-xl text-primary-fixed-dim mb-2">
          Acceso a contenidos
        </h2>
        <p className="mb-4 text-sm text-on-surface-variant">
          Se habilita sola al aprobar la solicitud. Una vez habilitada, la
          persona sigue leyendo los contenidos después del viaje, hasta que le
          quites el acceso.
        </p>
        <GrantAccessPanel
          applicationId={id}
          userId={application.user_id}
          fullName={application.full_name}
          approved={application.status === "approved"}
          grant={grant ?? null}
        />
      </div>
    </div>
  );
}

/**
 * Las banderas marcadas de una etapa, con la etiqueta que ya usa el resto del
 * panel. Sale de `flag: true` en las listas de `@/lib/health-history` y no de
 * una lista de nombres de columna escrita acá: así, cuando se agrega una
 * pregunta que obliga a revisión, este aviso se entera solo.
 */
function flaggedLabels<T extends object>(
  fields: FieldSpec<T>[],
  row: T | null | undefined
): string[] {
  if (!row) return [];
  return fields.flatMap((field) =>
    field.kind === "bool" && field.flag && row[field.key] ? [field.label] : []
  );
}

/** `confirmations` es jsonb: se lee defensivamente, no se castea. */
function confirmationLabels(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    item && typeof item === "object" && typeof (item as { label?: unknown }).label === "string"
      ? [(item as { label: string }).label]
      : []
  );
}
