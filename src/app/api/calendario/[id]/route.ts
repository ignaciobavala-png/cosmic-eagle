import { createPublicClient } from "@/lib/supabase/public";
import { buildIcs } from "@/lib/calendar";
import { localized } from "@/lib/localized";

/**
 * El `.ics` de una experiencia, para "Agregar a Apple / Outlook" (punto 12 del
 * feedback del 09/12/2026). Es el mismo dato que ya muestra la página pública
 * de la experiencia —nombre, fechas, ciudad—, así que no pide sesión: así el
 * link del mail abre directo en el calendario del celular.
 *
 * `trips` filtra los borradores en cada página y no en RLS (la policy deja leer
 * todos a `anon`): acá también.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response("No encontrado", { status: 404 });
  const locale = new URL(request.url).searchParams.get("lang") === "en" ? "en" : "es";

  const supabase = createPublicClient();
  const { data: trip } = await supabase
    .from("trips")
    .select("id, title, title_en, type, status, start_date, end_date, start_time, end_time, city, country")
    .eq("id", id)
    .neq("status", "draft")
    .maybeSingle();
  if (!trip) return new Response("No encontrado", { status: 404 });

  const ics = buildIcs({ ...trip, title: localized(locale, trip.title, trip.title_en) }, locale);
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      // `inline` y no `attachment`: en el celular abre directo "Agregar al
      // calendario" en vez de dejar un archivo en Descargas.
      "Content-Disposition": `inline; filename="cosmic-eagle-${trip.id.slice(0, 8)}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
