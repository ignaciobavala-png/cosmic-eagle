import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { TESTIMONIAL_PLACEMENTS } from "@/lib/testimonials";
import { DeleteTestimonialButton } from "./DeleteTestimonialButton";

type Row = {
  id: string;
  placement: string;
  quote: string;
  author_name: string;
  author_location: string | null;
  is_published: boolean;
};

const BOTON =
  "whitespace-nowrap rounded-lg bg-primary-container px-4 py-2.5 text-sm font-medium tracking-[0.05em] text-on-primary transition-colors hover:bg-primary-fixed";

/**
 * Listado del panel, ordenado como el sitio: primero lo que hoy se ve (la
 * biblioteca y la banda de Experiencias) y al final el archivo. La biblioteca
 * son artículos de la categoría `testimonios`, no filas de `testimonials`.
 *
 * Los del archivo no tienen botón de borrar: la organización pidió guardarlos.
 */
export default async function AdminTestimoniosPage() {
  const supabase = await createClient();
  const [{ data: testimonials }, { data: articles }] = await Promise.all([
    supabase
      .from("testimonials")
      .select("id, placement, quote, author_name, author_location, is_published, sort_order")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("articles")
      .select("id, title, status")
      .eq("category", "testimonios")
      .order("title"),
  ]);

  const de = (value: string): Row[] => testimonials?.filter((t) => t.placement === value) ?? [];
  const archivados = TESTIMONIAL_PLACEMENTS.filter((p) => !p.visible);

  return (
    <div>
      <h1 className="mb-3 font-display text-2xl text-primary-fixed-dim sm:text-3xl">
        Testimonios
      </h1>
      <p className="mb-10 max-w-2xl text-sm text-on-surface-variant">
        En el sitio hay testimonios en dos lugares: la biblioteca y la página de
        Experiencias. Cada uno se carga por separado.
      </p>

      <section className="mb-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg text-on-surface">
              Biblioteca — Contenidos → Testimonios
            </h2>
            <p className="text-sm text-on-surface-variant">
              Los relatos completos, cada uno con su página.
            </p>
          </div>
          <Link href="/admin/contenidos/nuevo?categoria=testimonios" className={BOTON}>
            Nuevo testimonio en la biblioteca
          </Link>
        </div>
        {!articles?.length ? (
          <p className="glass-card rounded-2xl px-5 py-4 text-sm text-on-surface-variant">
            Todavía no hay testimonios en la biblioteca.
          </p>
        ) : (
          <ul className="space-y-2">
            {articles.map((a) => (
              <li
                key={a.id}
                className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4"
              >
                <p className="font-display text-on-surface">{a.title}</p>
                <div className="flex items-center gap-4 text-sm">
                  {a.status !== "published" && <Etiqueta>Borrador</Etiqueta>}
                  <Link href={`/admin/contenidos/${a.id}`} className="text-secondary hover:underline">
                    Editar
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {TESTIMONIAL_PLACEMENTS.filter((p) => p.visible).map((placement) => (
        <section key={placement.value} className="mb-10">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg text-on-surface">{placement.label}</h2>
              <p className="text-sm text-on-surface-variant">{placement.where}</p>
            </div>
            <Link href="/admin/testimonios/nuevo" className={BOTON}>
              Nuevo testimonio en Experiencias
            </Link>
          </div>
          <Lista rows={de(placement.value)} conBorrar />
        </section>
      ))}

      <details className="rounded-2xl border border-outline-variant/60 p-5">
        <summary className="cursor-pointer font-display text-lg text-on-surface">
          Archivo ({archivados.reduce((n, p) => n + de(p.value).length, 0)}) — guardados, no se ven
          en el sitio
        </summary>
        <p className="mb-6 mt-2 max-w-2xl text-sm text-on-surface-variant">
          Para volver a mostrar uno, entrá a «Editar» y cambiá la sección a Experiencias.
        </p>
        <div className="space-y-8">
          {archivados.map((placement) => (
            <section key={placement.value}>
              <h3 className="mb-3 font-display text-on-surface">{placement.label}</h3>
              <Lista rows={de(placement.value)} />
            </section>
          ))}
        </div>
      </details>
    </div>
  );
}

function Etiqueta({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-outline px-3 py-1 text-xs text-on-surface-variant">
      {children}
    </span>
  );
}

function Lista({ rows, conBorrar = false }: { rows: Row[]; conBorrar?: boolean }) {
  if (!rows.length) {
    return (
      <p className="glass-card rounded-2xl px-5 py-4 text-sm text-on-surface-variant">
        Todavía no hay testimonios en esta sección.
      </p>
    );
  }
  return (
    <ul className="space-y-3">
      {rows.map((t) => (
        <li key={t.id} className="glass-card rounded-2xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-on-surface">
                {t.author_name}
                {t.author_location ? ` — ${t.author_location}` : ""}
              </p>
              <p className="mt-2 line-clamp-3 text-sm text-on-surface-variant">{t.quote}</p>
            </div>
            <div className="flex shrink-0 items-center gap-4 text-sm">
              {!t.is_published && <Etiqueta>Oculto</Etiqueta>}
              <Link href={`/admin/testimonios/${t.id}/editar`} className="text-secondary hover:underline">
                Editar
              </Link>
              {conBorrar && <DeleteTestimonialButton id={t.id} author={t.author_name} />}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
