import { effectiveTripStatus } from "@/lib/trip-status";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CalendarDays, Clock, MapPin, Users, Wallet } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { createClient } from "@/lib/supabase/server";
import { PageHero } from "@/components/ui/PageHero";
import { CreamSection } from "@/components/ui/CreamSection";
import { CtaLink } from "@/components/ui/CtaLink";
import { TitleRule } from "@/components/ui/TitleRule";
import { tripPlaceholderImage } from "@/lib/constants";
import {
  formatScheduleDay,
  formatAmount,
  type FormatLocale,
} from "@/lib/format";
import {
  groupScheduleByDay,
  localizeSchedule,
  parseSchedule,
} from "@/lib/trip-schedule";
import { localizeRow } from "@/lib/localized";
import { isTripType } from "@/lib/trip-type";
import { formatTripTime, isTripCategory } from "@/lib/trip-fields";
import { getSiteContent } from "@/lib/site-content";
import { todayUTC } from "@/lib/trip-dates";
import { parseRoomOptions, type RoomOption } from "@/lib/trip-rooms";
import { ScreeningForm } from "./solicitar/ScreeningForm";
import { parseTextGroups } from "@/lib/text-groups";
import { getSuggestedDiscountCode } from "@/lib/discounts";
import { getTranslations, setRequestLocale } from "next-intl/server";

type Props = { params: Promise<{ locale: string; id: string }> };

// Las etiquetas viven sobre la portada del hero, o sea sobre una foto: van
// opacas y no translucidas, que es lo unico que se lee sobre cualquier imagen.
const STATUS_CLASS: Record<string, string> = {
  open: "bg-[#f9d78f] text-[#05125a]",
  closed: "bg-[#05125a]/80 text-primary-container border border-primary-container/50",
  completed: "bg-[#05125a]/80 text-primary-container border border-primary-container/50",
  in_progress: "bg-[#05125a]/80 text-primary-container border border-primary-container/50",
};

// Postgres `date` llega como "YYYY-MM-DD": parsear y formatear en UTC evita que
// el timezone local corra la fecha un dia hacia atras.
function formatDate(iso: string, locale: FormatLocale = "es") {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(
    locale === "en" ? "en-US" : "es-CL",
    {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }
  );
}

function formatDateRange(
  startDate: string,
  endDate: string,
  locale: FormatLocale = "es"
) {
  return startDate === endDate
    ? formatDate(startDate, locale)
    : `${formatDate(startDate, locale)} — ${formatDate(endDate, locale)}`;
}

function nightsCount(startDate: string, endDate: string) {
  const ms =
    new Date(`${endDate}T00:00:00Z`).getTime() -
    new Date(`${startDate}T00:00:00Z`).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

async function getTrip(id: string, locale: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("trips")
    .select(
      "id, title, title_en, description, description_en, location, start_date, end_date, capacity, price, currency, deposit_amount, status, image_url, type, schedule, terms, terms_en, category, start_time, end_time, venue_type, venue_type_en, includes, includes_en, gallery, room_options"
    )
    .eq("id", id)
    .single();

  // Los borradores son visibles por RLS pero no deben tener pagina publica.
  if (!data || data.status === "draft") return null;

  // En /en cada campo usa su `_en` si está cargado (docs/I18N.md §6).
  return localizeRow(data, locale, [
    "title",
    "description",
    "terms",
    "venue_type",
    "includes",
  ]);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("ViajeDetalle");
  const trip = await getTrip(id, locale);

  if (!trip) return { title: t("meta.notFound") };

  return {
    title: `${trip.title} | Cosmic Eagle Journey`,
    description:
      trip.description ??
      `${trip.title} — ${trip.location ?? ""} · ${formatDateRange(trip.start_date, trip.end_date)}`,
  };
}

export default async function ViajePage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const formatLocale: FormatLocale = locale === "en" ? "en" : "es";
  const t = await getTranslations("ViajeDetalle");
  const tTrip = await getTranslations("TripTypes");
  const trip = await getTrip(id, locale);

  if (!trip) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const solicitarHref = `/viajes/${trip.id}/solicitar`;
  const isOpen = trip.status === "open";
  // La etiqueta sale de la fecha (corrección 6.6); `isOpen` sigue mirando el
  // estado guardado: es lo que abre o cierra las postulaciones.
  const estado = effectiveTripStatus(trip);

  // El filtro corto va en esta misma página (pedido de Sofía, 27/10): quien ya
  // tiene solicitud no lo ve de nuevo, sino un link a su pantalla de estado.
  // Sin viaje terminado, igual que el cierre del alta en /solicitar.
  const puedePostular = isOpen && trip.end_date >= todayUTC();
  let yaPostulo = false;
  let suggestedCode = "";
  if (user && puedePostular) {
    const { data: apps } = await supabase
      .from("my_applications")
      .select("id")
      .eq("trip_id", trip.id)
      .limit(1);
    yaPostulo = !!apps?.length;
    if (!yaPostulo) suggestedCode = await getSuggestedDiscountCode(supabase, trip.id);
  }
  const schedule = groupScheduleByDay(
    localizeSchedule(parseSchedule(trip.schedule), locale)
  );
  const hourFrom = formatTripTime(trip.start_time);
  const hourTo = formatTripTime(trip.end_time);
  const hours =
    hourFrom && hourTo
      ? t("hours.range", { from: hourFrom, to: hourTo })
      : (hourFrom ?? (hourTo ? t("hours.until", { to: hourTo }) : null));
  const categoria =
    isTripCategory(trip.category) && trip.category !== "mixto"
      ? tTrip(`category.${trip.category}`)
      : null;
  const content = await getSiteContent(locale);
  // Una sola politica para todas las experiencias (decision del 03/09): vive en
  // /admin/multimedia y no en `trips`. Vacia = la seccion no se dibuja.
  const cancelacion = content("condiciones.cancelacion").trim();
  // Condiciones con viñetas → grupos que suben a «Qué incluye»; de texto
  // corrido → se quedan abajo, junto al formulario.
  const termGroups = parseTextGroups(trip.terms);
  const termsText = termGroups ? null : trip.terms;

  const rooms = parseRoomOptions(trip.room_options);
  const gallery = trip.gallery ?? [];

  const details: {
    icon: typeof Wallet;
    label: string;
    value: string;
    rooms?: RoomOption[];
  }[] = [
    {
      icon: CalendarDays,
      label: t("fields.fechas"),
      value: formatDateRange(trip.start_date, trip.end_date, formatLocale),
    },
    {
      icon: Clock,
      label: t("fields.duracion"),
      value: t("nights", {
        count: nightsCount(trip.start_date, trip.end_date),
      }),
    },
    // Las horas van pegadas a las fechas y no como dato aparte: "11:00 a 21:00"
    // sin fecha no dice nada, y en una Sesion de un dia es la mitad del dato.
    ...(hours ? [{ icon: Clock, label: t("fields.horario"), value: hours }] : []),
    ...(trip.location
      ? [
          {
            icon: MapPin,
            label: t("fields.lugar"),
            // El tipo de establecimiento acompaña a la ciudad: "Casa de retiro ·
            // Guangualí, Los Vilos, Chile". La direccion exacta NO sale aca.
            value: trip.venue_type
              ? `${trip.venue_type} · ${trip.location}`
              : trip.location,
          },
        ]
      : []),
    {
      icon: Users,
      label: t("fields.cupo"),
      value: t("capacity", { count: trip.capacity }),
    },
    ...(categoria
      ? [{ icon: Users, label: t("fields.dirigidoA"), value: categoria }]
      : []),
    {
      icon: Wallet,
      label: t("fields.aporte"),
      value:
        trip.price > 0
          ? formatAmount(trip.price, formatLocale, trip.currency)
          : t("priceConfirm"),
      // Con variantes de habitación (Sofía, 27/10) el aporte se abre y las lista.
      rooms: rooms.length > 0 ? rooms : undefined,
    },
  ];

  const tipo = isTripType(trip.type) ? tTrip(`${trip.type}.one`) : trip.type;
  const cover = trip.image_url ?? tripPlaceholderImage(trip.id);

  return (
    <>
      <Header />
      <main className="pt-[var(--navbar-h)]">
        {/* El hero es el mismo P1 del resto del sitio, con la portada del viaje
            como imagen. Antes la portada era una tarjeta redondeada adentro de
            una columna de 5xl, que es como se veian las paginas del sistema
            anterior; todas las rutas publicas del rediseño abren con la imagen
            a sangre. */}
        <PageHero
          image={cover}
          imageAlt={t("hero.portadaAlt", { title: trip.title })}
          eyebrow={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-full bg-[#f9d78f] px-3 py-1 text-label-sm font-bold uppercase tracking-widest text-[#05125a]">
                {tipo}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-label-sm font-bold uppercase tracking-widest ${
                  STATUS_CLASS[estado] ?? ""
                }`}
              >
                {["open", "closed", "in_progress", "completed"].includes(estado)
                  ? tTrip(`status.${estado === "in_progress" ? "inProgress" : estado}`)
                  : estado}
              </span>
            </div>
          }
          title={trip.title}
          subtitle={trip.location ?? undefined}
          subtitleStyle="display"
          // Sin el hint "Ver la experiencia" (correcciones web 17/11, 6.4): la
          // persona ya está viendo esa experiencia.
          actions={
            isOpen
              ? [
                  {
                    label: user
                      ? t("hero.postularme")
                      : t("hero.loginPostularme"),
                    href: user
                      ? solicitarHref
                      : `/cuenta?next=${encodeURIComponent(solicitarHref)}`,
                    // El dorado sólido de "Ver experiencia" en la tarjeta: es
                    // el botón que se toca para llegar acá (08/10).
                    tone: "goldSolid",
                  },
                ]
              : []
          }
        />

        <CreamSection
          id="detalle"
          full={false}
        >
          <div className="mx-auto max-w-3xl">
            {/* Sin scroll reveal desde el 09/12 (feedback de la organización):
                en mobile el contenido aparecía tarde y la pantalla quedaba
                vacía a mitad de scroll. Todo está visible desde que carga. */}
            <div>
              <p className="mb-4 text-label-sm font-bold uppercase text-on-primary-container">
                {tipo}
              </p>
            </div>
            <div className="w-fit">
              <div>
                <h2 className="font-display text-headline-md font-bold text-[#05125a] md:text-headline-lg">
                  {t("detail.title")}
                </h2>
              </div>
              <TitleRule tone="blue" grow className="mt-3 mb-7" />
            </div>

            <div>
              {trip.description ? (
                <div className="space-y-5 text-body-md leading-relaxed text-[#05125a] text-left">
                  {trip.description
                    .split("\n")
                    .filter(Boolean)
                    .map((paragraph, i) => (
                      <p key={i}>{paragraph}</p>
                    ))}
                </div>
              ) : (
                <p className="text-body-md leading-relaxed text-[#05125a]">
                  {t("detail.empty")}
                </p>
              )}
            </div>

            {/* Fotos del lugar (retiros). Con una sola se ve grande; con más, grilla. */}
            {gallery.length > 0 && (
              <div>
                <ul
                  className={`mt-10 grid gap-3 ${gallery.length === 1 ? "grid-cols-1" : "grid-cols-2 md:grid-cols-3"}`}
                >
                  {gallery.map((src, i) => (
                    <li
                      key={src}
                      className={`relative aspect-[4/3] overflow-hidden rounded-2xl ${gallery.length > 1 && i === 0 ? "col-span-2 md:col-span-1" : ""}`}
                    >
                      <Image
                        src={src}
                        alt={`${trip.title} — ${i + 1}`}
                        fill
                        sizes="(min-width: 768px) 360px, 50vw"
                        className="object-cover"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Las fichas de datos sobre crema: tarjeta blanca con filete
                dorado. El `glass-card` de antes era vidrio dorado sobre fondo
                oscuro y sobre crema no se ve. */}
            <div>
              <dl className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {details.map(({ icon: Icon, label, value, rooms: roomList }) => (
                  <div
                    key={label}
                    className="rounded-2xl border border-[#f9d78f] bg-[#fff6eb] p-4"
                  >
                    <dt className="mb-1.5 flex items-center gap-2 text-xs uppercase tracking-widest text-on-primary-container">
                      <Icon size={14} />
                      {label}
                    </dt>
                    {roomList ? (
                      <dd className="text-[#05125a]">
                        <details className="group">
                          <summary className="cursor-pointer list-none">
                            {value}
                            <span className="ml-2 text-xs text-on-primary-container underline underline-offset-4 group-open:hidden">
                              {t("rooms.open")}
                            </span>
                          </summary>
                          <ul className="mt-3 flex flex-col gap-1.5 border-t border-[#f9d78f] pt-3 text-small">
                            {roomList.map((r) => (
                              <li key={r.label} className="flex justify-between gap-4">
                                <span className="capitalize">{r.label}</span>
                                <span className="font-semibold">
                                  {formatAmount(r.price, formatLocale, trip.currency)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      </dd>
                    ) : (
                      <dd className="text-[#05125a]">{value}</dd>
                    )}
                  </div>
                ))}
              </dl>
            </div>

            {/* El "Programa": en una Sesión es la grilla hora + actividad del
                flyer; en un Viaje va agrupado por jornada (Día 1, Día 2...), con
                la fecha derivada de la fecha de inicio. Sin actividades
                cargadas no se muestra nada. */}
            {schedule.length > 0 && (
              <div>
                <section className="mt-14">
                  <div className="w-fit">
                    <h3 className="font-display text-headline-md font-bold text-[#05125a]">
                      {t("program.title")}
                    </h3>
                    <TitleRule tone="blue" className="mt-3 mb-7" />
                  </div>
                  <div className="flex flex-col gap-6">
                    {schedule.map((group) => (
                      <div key={group.day ?? "sin-jornada"}>
                        {group.day !== null && (
                          <h4 className="mb-2 flex items-baseline gap-2 text-label-sm uppercase tracking-[0.12em] text-on-primary-container">
                            {t("program.day", { day: group.day })}
                            <span className="normal-case tracking-normal text-[#05125a]/70">
                              {formatScheduleDay(
                                trip.start_date,
                                group.day,
                                formatLocale
                              )}
                            </span>
                          </h4>
                        )}
                        <ol className="rounded-2xl border border-[#f9d78f] bg-[#fff6eb] px-5 py-2 sm:px-6">
                          {group.items.map((item, i) => (
                            <li
                              key={`${item.time}-${i}`}
                              className="flex items-baseline gap-4 border-b border-[#f9d78f]/50 py-4 last:border-b-0 sm:gap-6"
                            >
                              <span className="w-16 shrink-0 font-display text-body-lg tabular-nums text-on-primary-container sm:text-lead">
                                {item.time}
                              </span>
                              <span className="leading-snug text-[#05125a]">
                                {item.activity}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* "Qué incluye" es propio del Viaje: en una Sesión de un día no hay
                alojamiento ni traslados que enumerar, y por eso el formulario
                del panel ni siquiera muestra el campo.

                **Las Condiciones cargadas como listas suben acá** (correcciones
                de la organización, 18/12, §5): en Egipto cargaron en ese campo
                «Incluye / No incluye / Antes de inscribirte / Llegada y salida»
                con viñetas, y quedaba abajo del formulario, en un bloque
                corrido. Cada grupo va en su tarjeta, «Incluye» y «No incluye»
                lado a lado. Unas Condiciones de texto corrido (las de pago de
                las Sesiones) siguen abajo, junto al formulario. */}
            {(trip.includes || termGroups) && (
              <div>
                <section className="mt-14">
                  <div className="w-fit">
                    <h3 className="font-display text-headline-md font-bold text-[#05125a]">
                      {t("includes.title")}
                    </h3>
                    <TitleRule tone="blue" className="mt-3 mb-7" />
                  </div>
                  {trip.includes && (
                    <p className="whitespace-pre-line text-body-md leading-relaxed text-[#05125a]">
                      {trip.includes}
                    </p>
                  )}
                  {termGroups && (
                    <div
                      className={`grid gap-5 md:grid-cols-2 ${trip.includes ? "mt-7" : ""}`}
                    >
                      {termGroups.map((group, i) => (
                        <div
                          key={`${group.title}-${i}`}
                          className="rounded-2xl border border-[#f9d78f] bg-[#fff6eb] px-5 py-5 sm:px-6"
                        >
                          {group.title && (
                            <h4 className="mb-3 text-label-sm uppercase tracking-[0.12em] text-on-primary-container">
                              {group.title}
                            </h4>
                          )}
                          <ul className="space-y-2 text-body-md leading-snug text-[#05125a]">
                            {group.items.map((item, j) => (
                              <li key={j} className="flex gap-3">
                                <span
                                  aria-hidden="true"
                                  className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-[#b3964b]"
                                />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </CreamSection>

        {/* El cierre reemplaza al panel lateral pegajoso del diseño anterior: en
            el sistema nuevo cada página remata en una banda a todo el ancho. El
            CTA no se pierde — está también arriba, en el hero. */}
        <section
          className="w-full bg-[linear-gradient(160deg,#05125a_0%,#0a1f6e_100%)] px-margin-mobile py-20 md:px-margin-desktop md:py-24"
        >
          <div className="mx-auto max-w-2xl text-center">
            {isOpen ? (
              <>
                <div className="mx-auto w-fit">
                  <div>
                    <h2 className="font-display text-headline-md font-bold text-primary-container md:text-headline-lg">
                      {t("postulate.title")}
                    </h2>
                  </div>
                  <TitleRule align="center" grow className="mt-3 mb-7" />
                </div>

                <div>
                  <p className="mx-auto mt-6 max-w-lg text-body-md leading-relaxed text-white/75">
                    {t("postulate.body")}
                  </p>
                  {user && puedePostular && !yaPostulo ? (
                    <div className="mt-8 text-left">
                      <ScreeningForm
                        tripId={trip.id}
                        defaultEmail={user.email}
                        suggestedCode={suggestedCode}
                      />
                    </div>
                  ) : (
                    <div className="mt-8 flex justify-center">
                      <CtaLink
                        href={
                          user
                            ? solicitarHref
                            : `/cuenta?next=${encodeURIComponent(solicitarHref)}`
                        }
                      >
                        {user
                          ? yaPostulo
                            ? t("postulate.status")
                            : t("postulate.submit")
                          : t("postulate.loginSubmit")}
                      </CtaLink>
                    </div>
                  )}
                  {!user && (
                    <p className="mt-4 text-xs text-white/60">
                      {t.rich("postulate.needAccount", {
                        link: (chunks) => (
                          <Link
                            href={`/cuenta?modo=registro&next=${encodeURIComponent(solicitarHref)}`}
                            className="text-primary-container underline underline-offset-4"
                          >
                            {chunks}
                          </Link>
                        ),
                      })}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div>
                <h2 className="font-display text-headline-md font-bold text-primary-container md:text-headline-lg">
                  {trip.status === "completed"
                    ? t("closed.completed")
                    : t("closed.closed")}
                </h2>
                <p className="mx-auto mt-5 max-w-lg text-body-md leading-relaxed text-white/75">
                  {t("closed.body")}
                </p>
                <div className="mt-8 flex justify-center">
                  <CtaLink href="/viajes">{t("closed.cta")}</CtaLink>
                </div>
              </div>
            )}

            {/* Aporte + condiciones, como el pie del flyer. El cobro no pasa por
                la web: esto informa, no reserva. */}
            {(termsText || cancelacion) && (
              <div>
                <div className="mt-12 border-t border-primary-container/25 pt-8 text-left">
                  {termsText && (
                    <p className="whitespace-pre-line text-small leading-relaxed text-white/70">
                      {termsText}
                    </p>
                  )}
                  {cancelacion && (
                    <>
                      <p className="mb-2 mt-6 text-xs uppercase tracking-widest text-primary-container">
                        {t("cancellations")}
                      </p>
                      <p className="whitespace-pre-line text-small leading-relaxed text-white/70">
                        {cancelacion}
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
