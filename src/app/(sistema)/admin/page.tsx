import Link from "next/link";
import {
  BookOpen,
  CalendarCheck2,
  ClipboardList,
  Compass,
  Mail,
  UserCheck,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { loadContacts } from "@/lib/crm-data";
import { TRIP_TYPES, tripAdminPath, tripTypeLabel } from "@/lib/trip-type";
import { todayUTC } from "@/lib/trip-dates";
import { LAUNCH_KEY } from "@/lib/maintenance";
import { ctaClassName } from "@/components/ui/CtaLink";
import { LaunchCard } from "./LaunchCard";

/**
 * La guía de la entrega (23/12), cargada en "Envío material". Se busca por id y
 * no por link: si le cambian el nombre al link, el botón lo sigue; si dejan de
 * compartirla o la borran, el botón no aparece.
 */
const GUIDE_MATERIAL_ID = "8fa77e62-743e-48d1-aa3e-6576f32e76b8";

const STATUS_LABEL: Record<string, string> = {
  pending_review: "Pendiente",
  needs_conversation: "Conversemos",
  approved: "Aprobada",
  rejected: "Rechazada",
  expired: "Expirada",
};

function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("es-CL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default async function AdminDashboardPage() {
  const supabase = await createClient();

  const [
    { count: openRetiros },
    { count: totalRetiros },
    { count: openCeremonias },
    { count: totalCeremonias },
    contacts,
    { count: subscribers },
    { count: contactsCount },
    { data: upcomingTrips },
    { data: recentApplications },
    { data: launchRow },
    { data: guide },
  ] = await Promise.all([
    supabase
      .from("trips")
      .select("*", { count: "exact", head: true })
      .eq("type", "retiro")
      .eq("status", "open"),
    supabase
      .from("trips")
      .select("*", { count: "exact", head: true })
      .eq("type", "retiro"),
    supabase
      .from("trips")
      .select("*", { count: "exact", head: true })
      .eq("type", "ceremonia")
      .eq("status", "open"),
    supabase
      .from("trips")
      .select("*", { count: "exact", head: true })
      .eq("type", "ceremonia"),
    // Las tarjetas de solicitudes salen de la MISMA carga que usa el CRM, no de
    // un conteo propio: así el número de la tarjeta es el del filtro al que
    // lleva, y no pueden diferir (un comprobante por confirmar cuenta en los dos).
    loadContacts(supabase),
    supabase
      .from("newsletter_subscribers")
      .select("*", { count: "exact", head: true }),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("is_admin", false),
    // "Proximo" es literal: sin el filtro por fecha, el orden ascendente
    // devolvia el viaje MAS VIEJO de la base y la tarjeta anunciaba como
    // proximo algo que ya habia pasado. Se descarta lo terminado, no lo
    // empezado: un viaje en curso sigue siendo el proximo hito del panel.
    supabase
      .from("trips")
      .select("id, title, start_date, end_date, capacity, status, type")
      .in("status", ["open", "closed"])
      .gte("end_date", todayUTC())
      .order("start_date", { ascending: true })
      .limit(4),
    supabase
      .from("applications")
      .select("id, user_id, full_name, previous_ceremonies, created_at, trips(title)")
      .eq("status", "pending_review")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase.from("site_content").select("value").eq("key", LAUNCH_KEY).maybeSingle(),
    supabase
      .from("materiales")
      .select("share_token")
      .eq("id", GUIDE_MATERIAL_ID)
      .maybeSingle(),
  ]);

  const needsAction = contacts.filter((c) => c.action !== null).length;
  const travelers = contacts.filter((c) => c.state === "viajero").length;

  const stats = [
    // Un solo KPI para viajes y sesiones (Sofía, 14/10). Lleva al listado de
    // viajes; el detalle por tipo queda en el hint.
    {
      href: TRIP_TYPES.retiro.adminPath,
      label: "Experiencias activas",
      value: (openRetiros ?? 0) + (openCeremonias ?? 0),
      hint: `${openRetiros ?? 0} de ${totalRetiros ?? 0} retiros · ${openCeremonias ?? 0} de ${totalCeremonias ?? 0} sesiones`,
      icon: Compass,
    },
    {
      href: "/admin/crm?accion=1",
      label: "Requiere acción",
      value: needsAction,
      hint: "solicitudes por revisar y pagos por confirmar",
      icon: ClipboardList,
      highlight: needsAction > 0,
    },
    {
      href: "/admin/crm?estado=viajero",
      label: "Aprobaciones vigentes",
      value: travelers,
      hint: "personas con reserva aprobada",
      icon: UserCheck,
    },
    {
      href: "/admin/crm",
      label: "Personas en el CRM",
      value: contactsCount ?? 0,
      hint: "segmentar y enviar correos",
      icon: Users,
    },
    {
      href: "/admin/suscriptores",
      label: "Suscriptores",
      value: subscribers ?? 0,
      hint: "newsletter del footer",
      icon: Mail,
    },
    {
      href: upcomingTrips?.[0]
        ? tripAdminPath(upcomingTrips[0].type)
        : TRIP_TYPES.retiro.adminPath,
      label: "Próxima experiencia",
      value: upcomingTrips?.[0] ? formatDate(upcomingTrips[0].start_date) : "—",
      hint: upcomingTrips?.[0]?.title ?? "sin experiencias programadas",
      icon: CalendarCheck2,
      isText: true,
    },
  ];

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl text-primary-fixed-dim">Dashboard</h1>
        {guide?.share_token && (
          <a
            href={`/material/${guide.share_token}`}
            target="_blank"
            rel="noreferrer"
            className={ctaClassName("gold", "sm")}
          >
            <BookOpen size={16} aria-hidden />
            Guía y documentos
          </a>
        )}
      </div>

      <LaunchCard
        launched={launchRow?.value === "true"}
        maintenanceEnabled={process.env.MAINTENANCE_MODE === "on"}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-10">
        {stats.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className={`glass-card rounded-2xl p-6 block hover:border-primary-fixed-dim/40 transition-colors ${
                card.highlight ? "border-secondary/40" : ""
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-on-surface-variant tracking-[0.05em] uppercase">
                  {card.label}
                </p>
                <Icon size={18} className="text-secondary shrink-0" />
              </div>
              <p
                className={`font-display text-primary-fixed-dim mb-1 ${
                  card.isText ? "text-xl leading-tight" : "text-4xl"
                }`}
              >
                {card.value}
              </p>
              <p className="text-xs text-on-surface-variant truncate">
                {card.hint}
              </p>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl text-primary-fixed-dim">
              Solicitudes recientes
            </h2>
            <Link
              href="/admin/crm?accion=1"
              className="text-xs text-secondary hover:underline"
            >
              Ver todas
            </Link>
          </div>

          {!recentApplications || recentApplications.length === 0 ? (
            <p className="text-on-surface-variant text-sm">
              No hay solicitudes pendientes.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-outline-variant/40">
              {recentApplications.map((app) => (
                <li key={app.id} className="py-3">
                  <Link
                    href={`/admin/crm/${app.user_id}`}
                    className="flex items-center justify-between gap-4 group"
                  >
                    <div className="min-w-0">
                      <p className="text-on-surface font-medium truncate group-hover:text-primary-fixed-dim transition-colors">
                        {app.full_name}
                      </p>
                      <p className="text-xs text-on-surface-variant truncate">
                        {app.trips?.title ?? "—"} ·{" "}
                        {app.previous_ceremonies === 0
                          ? "primera vez"
                          : `${app.previous_ceremonies} previas`}
                      </p>
                    </div>
                    <span className="text-[10px] uppercase font-bold tracking-widest text-secondary shrink-0">
                      {STATUS_LABEL.pending_review}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl text-primary-fixed-dim">
              Próximas experiencias
            </h2>
            <div className="flex items-center gap-3">
              <Link
                href={TRIP_TYPES.retiro.adminPath}
                className="text-xs text-secondary hover:underline"
              >
                Retiros
              </Link>
              <Link
                href={TRIP_TYPES.ceremonia.adminPath}
                className="text-xs text-secondary hover:underline"
              >
                Sesiones
              </Link>
            </div>
          </div>

          {!upcomingTrips || upcomingTrips.length === 0 ? (
            // Ahora la lista puede quedar vacia con viajes cargados: son todos
            // pasados. El vacio dice eso y no "no hay nada publicado".
            <p className="text-on-surface-variant text-sm">
              No hay experiencias por delante.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-outline-variant/40">
              {upcomingTrips.map((trip) => (
                <li key={trip.id} className="py-3">
                  <Link
                    href={`/admin/experiencias/${trip.id}/editar`}
                    className="flex items-center justify-between gap-4 group"
                  >
                    <div className="min-w-0">
                      <p className="text-on-surface font-medium truncate group-hover:text-primary-fixed-dim transition-colors">
                        {trip.title}
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        {tripTypeLabel(trip.type)} ·{" "}
                        {trip.start_date === trip.end_date
                          ? formatDate(trip.start_date)
                          : `${formatDate(trip.start_date)} – ${formatDate(trip.end_date)}`}
                      </p>
                    </div>
                    <span className="text-xs text-on-surface-variant shrink-0">
                      cupo {trip.capacity}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
