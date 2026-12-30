import { createClient } from "@/lib/supabase/server";
import { PaymentMethodForm } from "./PaymentMethodForm";
import { TripPaymentLink } from "./TripPaymentLink";
import { createPaymentMethod, savePaymentMethod } from "./actions";

/**
 * Los medios de cobro que se le muestran a quien ya tiene la solicitud
 * aprobada, en la pantalla de estado y en el mail.
 *
 * Esta seccion existe porque los datos bancarios NO pueden vivir en el repo
 * (docs/PAGOS.md): son cuentas de personas reales y el repo esta en GitHub. La
 * migracion siembra los dos rieles vacios e inactivos; los numeros los carga
 * Estela desde acá.
 */
export default async function AdminPagosPage() {
  const supabase = await createClient();

  const { data: methods } = await supabase
    .from("payment_methods")
    .select("*")
    .order("sort_order", { ascending: true });

  // Las experiencias que todavía no terminaron: a las pasadas no se les cobra.
  const hoy = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
  const { data: trips } = await supabase
    .from("trips")
    .select("id, title, payment_url")
    .gte("end_date", hoy)
    .order("start_date", { ascending: true });

  const activos = methods?.filter((m) => m.is_active).length ?? 0;

  return (
    <div>
      <h1 className="mb-3 font-display text-2xl text-primary-fixed-dim sm:text-3xl">
        Pagos
      </h1>

      <p className="mb-3 max-w-2xl text-sm text-on-surface-variant">
        Los datos que ve una persona en su cuenta cuando su solicitud queda
        aprobada (no viajan en el correo). Se muestran todos los que estén marcados como visibles y elige ella el que
        le sirva, así que conviene que cada uno diga a quién le corresponde.
      </p>
      <p className="mb-8 max-w-2xl text-sm text-on-surface-variant">
        El pago sigue confirmándose a mano: cuando suba el comprobante te va a
        llegar un aviso, y desde la solicitud lo marcás como pagado.
      </p>

      {activos === 0 && (
        <div className="glass-card mb-8 rounded-xl border-error/40 px-5 py-4">
          <p className="text-sm font-medium text-error">
            Ahora mismo no hay ningún medio de pago visible. A quien apruebes no va
            a encontrar en su cuenta dónde pagar.
          </p>
        </div>
      )}

      <section className="mb-10 max-w-2xl">
        <h2 className="mb-2 font-display text-xl text-primary-fixed-dim">
          Link de Encuadrado de cada sesión o retiro
        </h2>
        <p className="mb-4 text-sm text-on-surface-variant">
          Pegá el enlace que genera Encuadrado para ese evento. La persona con la
          solicitud aprobada lo ve como «Pagar con tarjeta», en su cuenta y en el
          correo de aprobación. Dejalo vacío y guardá para quitarlo.
        </p>
        {trips?.length ? (
          <ul className="space-y-3">
            {trips.map((trip) => (
              <li key={trip.id} className="glass-card rounded-2xl p-4">
                <TripPaymentLink id={trip.id} title={trip.title} url={trip.payment_url} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-on-surface-variant">No hay experiencias próximas.</p>
        )}
      </section>

      <h2 className="mb-4 font-display text-xl text-primary-fixed-dim">
        Transferencias y otros medios
      </h2>
      <div className="max-w-2xl space-y-8">
        {methods?.map((method) => (
          <PaymentMethodForm
            key={method.id}
            id={method.id}
            action={savePaymentMethod.bind(null, method.id)}
            values={method}
            submitLabel="Guardar cambios"
          />
        ))}

        <div>
          <h2 className="mb-3 font-display text-xl text-primary-fixed-dim">
            Agregar otro medio de pago
          </h2>
          <PaymentMethodForm action={createPaymentMethod} submitLabel="Agregar" />
        </div>
      </div>
    </div>
  );
}
