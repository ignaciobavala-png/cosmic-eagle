import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { IMPROVEMENTS, INTENTIONS, SAFETY, SATISFACTION } from "@/lib/survey";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("es-CL", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function average(values: number[]) {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function percent(part: number, total: number) {
  return total === 0 ? "—" : `${Math.round((part / total) * 100)}%`;
}

/** "4,6 · Muy satisfecho" — el promedio y la etiqueta del entero más cercano. */
function scaleSummary(avg: number | null, scale: typeof SATISFACTION) {
  if (avg === null) return "—";
  const label = scale.find((o) => o.value === Math.round(avg))?.label.es ?? "";
  return `${avg.toFixed(1).replace(".", ",")} · ${label.replace(/^\d — /, "").replace(/\.$/, "")}`;
}

/**
 * Las respuestas de la encuesta de experiencia (correo [9], 16/12).
 *
 * **Son anónimas**: `survey_responses` no tiene usuario ni solicitud, sólo el
 * viaje. Por eso acá no hay nombres ni links a la persona, y no tiene que
 * haberlos. Se filtra por experiencia con `?viaje=`.
 *
 * El SELECT lo habilita `survey_responses_admin_select`; el layout de /admin ya
 * bloquea a los no-admin.
 */
export default async function AdminEncuestasPage({
  searchParams,
}: {
  searchParams: Promise<{ viaje?: string }>;
}) {
  const { viaje } = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("survey_responses")
    .select("id, trip_id, first_time, satisfaction, intentions, safety, recommend, improvements, comment, created_at")
    .order("created_at", { ascending: false });
  if (viaje) query = query.eq("trip_id", viaje);
  const { data: responses } = await query;

  // Las experiencias que tienen al menos una respuesta, para el filtro.
  const { data: all } = await supabase.from("survey_responses").select("trip_id");
  const tripIds = [...new Set((all ?? []).map((r) => r.trip_id).filter((id): id is string => !!id))];
  const { data: trips } = tripIds.length
    ? await supabase.from("trips").select("id, title, start_date").in("id", tripIds).order("start_date", { ascending: false })
    : { data: [] };
  const tripTitle = new Map((trips ?? []).map((t) => [t.id, t.title]));

  const rows = responses ?? [];
  const total = rows.length;
  const intentions = rows.map((r) => r.intentions).filter((v): v is number => v !== null);
  const improvementCounts = IMPROVEMENTS.map((i) => ({
    ...i,
    count: rows.filter((r) => r.improvements.includes(i.key)).length,
  }))
    .filter((i) => i.count > 0)
    .sort((a, b) => b.count - a.count);
  const comments = rows.filter((r) => r.comment);

  const stats = [
    { label: "Respuestas", value: String(total) },
    { label: "Satisfacción", value: scaleSummary(average(rows.map((r) => r.satisfaction)), SATISFACTION) },
    {
      label: "Intenciones",
      value: scaleSummary(average(intentions), INTENTIONS),
      note:
        total - intentions.length > 0
          ? `${total - intentions.length} sin intenciones específicas`
          : undefined,
    },
    { label: "Seguridad y cuidado", value: scaleSummary(average(rows.map((r) => r.safety)), SAFETY) },
    { label: "Lo recomendarían", value: percent(rows.filter((r) => r.recommend).length, total) },
    { label: "Primera ceremonia", value: percent(rows.filter((r) => r.first_time).length, total) },
  ];

  const pill = (active: boolean) =>
    `rounded-full border px-3 py-1.5 text-xs transition-colors ${
      active
        ? "border-primary-fixed-dim bg-primary-container/10 text-primary-fixed-dim"
        : "border-outline-variant/50 text-on-surface-variant hover:text-on-surface"
    }`;

  return (
    <div>
      <div className="mb-8">
        <h1 className="font-display text-3xl text-primary-fixed-dim">Encuestas</h1>
        <p className="mt-1 max-w-2xl text-sm text-on-surface-variant">
          Lo que responden en la encuesta de experiencia, que sale sola por correo unos días
          después de cada experiencia. Es anónima: se sabe de qué experiencia es cada
          respuesta, no de quién.
        </p>
      </div>

      {(trips ?? []).length > 0 && (
        <div className="mb-8 flex flex-wrap gap-2">
          <Link href="/admin/encuestas" className={pill(!viaje)}>
            Todas
          </Link>
          {(trips ?? []).map((t) => (
            <Link key={t.id} href={`/admin/encuestas?viaje=${t.id}`} className={pill(viaje === t.id)}>
              {t.title}
            </Link>
          ))}
        </div>
      )}

      {total === 0 ? (
        <div className="glass-card rounded-2xl p-8 text-center">
          <p className="text-on-surface-variant">Todavía no hay respuestas.</p>
        </div>
      ) : (
        <>
          <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-3">
            {stats.map((s) => (
              <div key={s.label} className="glass-card rounded-2xl p-5">
                <p className="text-xs uppercase tracking-[0.05em] text-on-surface-variant">{s.label}</p>
                <p className="mt-2 text-lg text-on-surface">{s.value}</p>
                {s.note && <p className="mt-1 text-xs text-on-surface-variant">{s.note}</p>}
              </div>
            ))}
          </div>

          <section className="glass-card mb-8 rounded-2xl p-6">
            <h2 className="font-display text-xl text-primary-fixed-dim">Qué mejorar</h2>
            {improvementCounts.length === 0 ? (
              <p className="mt-3 text-sm text-on-surface-variant">Nadie marcó ningún aspecto.</p>
            ) : (
              <ul className="mt-4 flex flex-col gap-2 text-sm">
                {improvementCounts.map((i) => (
                  <li key={i.key} className="flex items-center justify-between gap-4">
                    <span className="text-on-surface">{i.label.es.replace(/\.$/, "")}</span>
                    <span className="text-on-surface-variant">
                      {i.count} · {percent(i.count, total)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="glass-card rounded-2xl p-6">
            <h2 className="font-display text-xl text-primary-fixed-dim">Comentarios</h2>
            {comments.length === 0 ? (
              <p className="mt-3 text-sm text-on-surface-variant">Nadie dejó comentarios.</p>
            ) : (
              <ul className="mt-4 divide-y divide-outline-variant/40">
                {comments.map((r) => (
                  <li key={r.id} className="py-4">
                    <p className="whitespace-pre-line text-sm text-on-surface">{r.comment}</p>
                    <p className="mt-2 text-xs text-on-surface-variant">
                      {formatDate(r.created_at)}
                      {!viaje && r.trip_id && tripTitle.get(r.trip_id) ? ` · ${tripTitle.get(r.trip_id)}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
