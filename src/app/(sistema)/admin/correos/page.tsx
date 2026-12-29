import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { EMAIL_TEMPLATES } from "@/lib/email/templates";

/**
 * Editor de correos (nov 2026): lista de los correos del embudo con cuántos
 * textos tienen cambiados. El marco, la lógica y los datos de pago siguen en
 * el código; se editan asuntos, títulos, párrafos y botones.
 */
export default async function AdminCorreosPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("email_templates")
    .select("template_key, field_key");

  const edited: Record<string, number> = {};
  for (const row of data ?? []) {
    edited[row.template_key] = (edited[row.template_key] ?? 0) + 1;
  }

  return (
    <div>
      <h1 className="mb-2 font-display text-2xl text-primary-fixed-dim sm:text-3xl">
        Mailing
      </h1>
      <p className="mb-8 max-w-2xl text-sm text-on-surface-variant">
        Todos los correos que manda la plataforma, en texto simple y sin diseño.
        Cada persona recibe el correo en el idioma del sitio en que postuló:
        cada texto tiene su versión en español y en inglés. Si algo no te gusta,
        «Restaurar» devuelve el texto original.
      </p>

      <div className="glass-card mb-10 max-w-3xl rounded-2xl p-5 text-sm text-on-surface-variant">
        <h2 className="mb-3 font-display text-lg text-on-surface">Cómo funciona</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-on-surface">No hay un correo por evento.</strong> Cada correo es
            un molde que sirve para todos los viajes y sesiones: la plataforma completa sola el
            nombre de la persona, el del evento y la fecha.
          </li>
          <li>
            Por eso, <strong className="text-on-surface">cuando un evento ya pasó no hay que editar
            nada</strong>: el siguiente usa el mismo molde con sus propios datos.
          </li>
          <li>
            Lo que cambies vale <strong className="text-on-surface">desde ahora y para todos los
            eventos</strong>. Los correos que ya se enviaron no cambian.
          </li>
          <li>
            Las palabras entre llaves, como <code>{"{nombre}"}</code> o <code>{"{fechas}"}</code>,
            son huecos: al enviar se reemplazan por el dato real. «Hola {"{nombre}"}» le llega a
            Camila como «Hola Camila». Hay que dejarlas escritas tal cual.
          </li>
        </ul>
        <a
          href="/admin/correos/word"
          download
          className="mt-4 inline-block rounded-lg border border-primary-fixed-dim/50 px-4 py-2 text-sm text-primary-fixed-dim hover:bg-primary-container/20"
        >
          Descargar todos los correos en Word
        </a>
      </div>

      <h2 className="mb-3 font-display text-lg text-on-surface">Recordatorios antes del evento</h2>
      <Link
        href="/admin/recordatorios"
        className="glass-card mb-10 block rounded-2xl p-5 transition-colors hover:border-primary-fixed-dim"
      >
        <h3 className="font-display text-lg text-on-surface">Recordatorios del viaje o la sesión</h3>
        <p className="mt-2 text-sm text-on-surface-variant">
          Los mensajes que salen solos unos días antes del evento (10 y 2 días por
          defecto): se configura el texto y cuántos días antes sale cada uno.
        </p>
      </Link>

      <h2 className="mb-3 font-display text-lg text-on-surface">Comunicaciones de la inscripción</h2>

      <ul className="grid gap-4 sm:grid-cols-2">
        {EMAIL_TEMPLATES.map((t) => (
          <li key={t.key}>
            <Link
              href={`/admin/correos/${t.key}`}
              className="glass-card block h-full rounded-2xl p-5 transition-colors hover:border-primary-fixed-dim"
            >
              <p className="text-xs uppercase tracking-widest text-on-surface-variant/70">
                {t.code}
              </p>
              <h2 className="mt-1 font-display text-lg text-on-surface">{t.label}</h2>
              <p className="mt-2 text-sm text-on-surface-variant">{t.when}</p>
              <p className="mt-3 text-xs text-primary-fixed-dim">
                {edited[t.key]
                  ? `${edited[t.key]} ${edited[t.key] === 1 ? "texto editado" : "textos editados"}`
                  : "Con los textos originales"}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
