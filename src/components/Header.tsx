"use client";

import { useTranslations } from "next-intl";
import { useUIStore } from "@/lib/store";
import { IMAGES, NAV_LINKS, SHOW_LOCALE_SWITCH } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { useSignedIn } from "@/lib/use-signed-in";
import { useGateModal } from "@/lib/use-gate-modal";
import { AnimatePresence, motion } from "framer-motion";
import { CtaLink } from "@/components/ui/CtaLink";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import {
  Menu,
  X,
  Info,
  Sparkles,
  BookOpen,
  User,
  ChevronDown,
  Lock,
} from "lucide-react";
import Image from "next/image";
// El `Link` del panel no se localiza (`/en/admin` no existe), asi que va el de
// Next pelado. El resto de los links internos usan el de next-intl: el de
// `next/link` pierde el `/en` al navegar y el `usePathname` de
// `next/navigation` devuelve la ruta CON prefijo, con lo que el estado activo
// del menu no matchearia nunca en ingles.
import NextLink from "next/link";
import { Link, usePathname } from "@/i18n/navigation";
import { useEffect, useState } from "react";

const iconMap = {
  Info,
  Sparkles,
  BookOpen,
  User,
};

type AccountProfile = {
  fullName: string | null;
  isAdmin: boolean;
} | null;

export function Header() {
  const t = useTranslations("Header");
  const { drawerOpen, toggleDrawer, setDrawerOpen } = useUIStore();
  const pathname = usePathname();
  const [profile, setProfile] = useState<AccountProfile>(null);
  const signedIn = useSignedIn();
  // Los accesos cerrados para invitados se pueden apretar: abren el aviso de
  // sesión en vez de quedar apagados sin explicación.
  const tg = useTranslations("GateModal");
  const { openGate, gateModal } = useGateModal();

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!user) {
        setProfile(null);
        return;
      }

      const { data } = await supabase
        .from("profiles")
        .select("full_name, is_admin")
        .eq("id", user.id)
        .single();

      if (!active) return;
      setProfile({
        fullName: data?.full_name ?? null,
        isAdmin: data?.is_admin ?? false,
      });
    }

    load();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => load());

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // El contenido de la cuenta es el mismo para el `Link` del viajero y para el
  // `<a>` del panel: se arma una vez y lo usan los dos.
  const accountContent = profile ? (
    <>
      {/* El avatar es siempre la inicial del nombre (Sofía, 14/10): no se
          sube foto, así que `avatar_url` ya no se lee ni se muestra. */}
      <span
        aria-hidden="true"
        className="flex h-7 w-7 items-center justify-center rounded-full border border-primary-container/60 font-display text-sm leading-none text-primary-container"
      >
        {(profile.fullName?.trim()?.[0] ?? "?").toUpperCase()}
      </span>
      <span className="font-display text-label-sm uppercase">
        {profile.fullName?.split(" ")[0] || t("accountFallback")}
      </span>
    </>
  ) : null;

  return (
    <>
      {/* El fondo sale del mockup aprobado de Julia (`homepage_correccion.html`,
          entrega del 02/09): degrade horizontal recto de #05125a a #0079b3, sin
          mesetas. Antes se muestreaba del PNG `navbar.png` y quedaba plano hasta
          el 31% y rematando en #026fab; el codigo de ella es la referencia y su
          `--azul-claro` es #0079b3. Se hace en CSS por lo mismo que la banda
          dorada y "La humanidad" (docs/HOME_REDISENO.md §6.1): pesa cero, no se
          pixela y acompana cualquier ancho de viewport. Es la misma familia de
          degrade que ya usa el footer, pero al reves de arriba a abajo.

          Ojo: el navbar paso a ser OPACO. Antes era vidrio y el hero le pasaba
          por debajo; en el mockup es una banda solida y el contenido arranca
          abajo. Por eso cada `main` compensa con `pt-[var(--navbar-h)]`. */}
      <header className="fixed top-0 w-full z-50 bg-[linear-gradient(to_right,#05125a_0%,#0079b3_100%)]">
        {/* La barra horizontal arranca en `lg` (1024px). Antes arrancaba en
            `md` y entre 768 y ~1150 no entraba: "Registrarse" terminaba en
            x=1040 con pantalla de 1024 (medido el 29/09), x=1108 con el
            selector ES/EN. Por eso, SOLO entre `lg` y `xl`, el margen del nav
            baja de 64 a 32px y el padding de cada link de 28 a 12px: a 1024
            todo termina en x=992, con 32px parejos a cada lado. Desde `xl` es
            el diseño aprobado sin cambios. Debajo de 1024, hamburguesa. */}
        {/* La barra va a TODO el ancho: el `max-w-narrative` (1200px
            centrados) era un desvio nuestro — el mockup de Julia no tiene tope,
            solo `padding: 0 60px`. En una pantalla de 1920 dejaba 360px muertos
            a cada lado y la barra se leia vacia con todo apretado en el medio,
            que es lo que Sofia describio como "comprimido" (reunion del 04/09).

            Es una grilla de tres columnas y no un `justify-between`: con
            `1fr auto 1fr` las secciones quedan centradas contra el VIEWPORT y
            no contra el hueco que dejan el logo y el CTA, que miden distinto
            (y el derecho cambia de ancho segun haya sesion o no).

            Los tracks laterales van `minmax(max-content,1fr)` y no `1fr` pelado:
            cuando el contenido no entra (ver abajo), un `1fr` se comprime por
            debajo del ancho del logo y lo aplasta a cero. */}
        <nav className="grid grid-cols-[auto_1fr] lg:grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-center gap-4 px-margin-mobile md:px-margin-desktop lg:px-8 xl:px-margin-desktop h-14 md:h-16 w-full">
          <Link href="/" className="shrink-0 justify-self-start">
            <Image
              src={IMAGES.logo}
              alt="Cosmic Eagle"
              width={914}
              height={267}
              priority
              sizes="(min-width: 1024px) 280px, 220px"
              className="h-9 md:h-11 w-auto object-contain"
            />
          </Link>

          <ul className="hidden lg:flex items-center justify-center gap-2">
            {NAV_LINKS.filter((l) => l.href !== "/cuenta").map((link) => {
              const isActive = pathname.startsWith(link.href);
              // Pedido de Ignacio (25/09): si los hijos del desplegable estan
              // bloqueados para invitados, el link padre tampoco puede
              // navegar directo a la pagina — antes se podia sortear el
              // candado de los hijos tocando "Experiencias"/"Contenidos" y
              // era inconsistente. Mismo criterio en mobile (ver mas abajo).
              const parentLocked =
                link.childrenRequireAuth && signedIn === false;
              const labelContent = (
                <>
                  <span
                    className={`transition-[filter] duration-200 group-hover:brightness-110 ${
                      isActive
                        ? "text-primary-container"
                        : "bg-[linear-gradient(90deg,#f9d78f,#b3964b)] bg-clip-text text-transparent"
                    }`}
                  >
                    {t(link.labelKey)}
                  </span>
                  {link.children && (
                    <ChevronDown
                      size={13}
                      aria-hidden="true"
                      className="text-primary-fixed-dim transition-transform duration-200 group-hover:rotate-180"
                    />
                  )}
                </>
              );
              return (
                // El Escape va en el `li` y no en el panel: cuando el
                // desplegable se abre por teclado el foco puede estar en el
                // link PADRE, que es hijo directo de este `li` y no del panel.
                // Cierra soltando el foco, que es el unico disparador que se
                // queda pegado (el hover se va solo y no se puede apagar desde
                // JS).
                <li
                  key={link.href}
                  className="relative group"
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      (e.target as HTMLElement).blur();
                    }
                  }}
                >
                  {/* **El `blur` al click es lo que despega el desplegable.**
                      El panel tiene dos disparadores, `:hover` y
                      `:focus-within`; el segundo no se apaga solo, y un link
                      clickeado con el mouse se queda con el foco en Chrome y
                      Firefox (Safari no se lo da, de ahi que el sintoma se vea
                      "en algunos navegadores"). Cuando el click ADEMAS cambia
                      de ruta no se notaba, porque Next devuelve el foco al
                      `body` en la transicion; pero los hijos son anclas de la
                      misma pagina, asi que no hay transicion y el menu quedaba
                      abierto hasta clickear en cualquier otro lado — ni Escape
                      ni el scroll lo cerraban (medido el 17/09).

                      `detail > 0` distingue el click de puntero del Enter del
                      teclado, que llega como click con `detail: 0`: ahi el foco
                      NO se suelta, o se perderia la navegacion por teclado.

                      Se hace asi y no cambiando `focus-within` por
                      `:has(:focus-visible)` —que seria la solucion elegante—
                      porque con eso Chromium pierde el foco al tabular del
                      padre al primer hijo y saltea el submenu entero (medido:
                      el Tab cae en `body`). */}
                  {/* El dorado va en DEGRADE (#f9d78f -> #b3964b, pedido de
                      Julia del 08/09), y un degrade solo se puede pintar
                      sobre el fondo: de ahi el `bg-clip-text` con el texto
                      transparente.

                      Por eso el degrade va en un `span` propio y NO en el
                      Link: con el texto transparente heredado, el chevron
                      —que es un SVG con `currentColor`— se volveria
                      invisible. El icono se pinta aparte.

                      La seccion activa se distingue con el dorado claro
                      entero (`primary-container`, que es el extremo brillante
                      del mismo degrade) en vez de con otro color: asi el
                      estado activo no se sale de lo que pidio. */}
                  {parentLocked ? (
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      title={tg("hint")}
                      onClick={() => openGate(link.href)}
                      className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap px-3 xl:px-[1.75rem] py-2 font-display text-[13px] uppercase tracking-[0.115em]"
                    >
                      {labelContent}
                      <Lock size={12} aria-hidden="true" className="shrink-0 opacity-70" />
                    </button>
                  ) : (
                    <Link
                      href={link.href}
                      onClick={(e) => {
                        if (e.detail > 0) e.currentTarget.blur();
                      }}
                      className="flex items-center gap-1.5 whitespace-nowrap px-3 xl:px-[1.75rem] py-2 font-display text-[13px] uppercase tracking-[0.115em]"
                    >
                      {labelContent}
                    </Link>
                  )}

                  {/* El wrapper arranca pegado al link (`top-full`) y la
                      separacion visual la da su `pt-2`: con un `top` desplazado
                      queda un hueco muerto entre las dos cajas y el menu se
                      cierra al bajar el mouse en diagonal. Por eso el
                      desplazamiento de entrada lo hace el panel de adentro y no
                      este wrapper: moverlo a el abriria ese hueco.

                      Va CENTRADO bajo el link (`left:50%` en el CSS de Julia)
                      y no pegado al borde izquierdo, que hacia que el panel
                      colgara de una esquina y se leyera como una caja suelta.

                      **El centrado va con margen negativo y NO con
                      `-translate-x-1/2`, y la entrada con `margin-top` y no con
                      `translate-y`**: un `transform` en cualquier ancestro
                      convierte a ese ancestro en el bloque contenedor de un
                      `background-attachment: fixed`, y el velo del panel
                      depende justamente de que ese fondo se resuelva contra la
                      PANTALLA para empalmar con el degrade del navbar. Con el
                      transform puesto, el degrade arrancaba en el borde
                      izquierdo del panel y el menu quedaba varios tonos mas
                      oscuro que la barra de la que cuelga (medido el 10/09:
                      el navbar en (2,69,134) contra el panel en (5,30,101)).
                      Por eso el ancho `w-[18rem]` y el `-ml-[9rem]` van
                      juntos: si cambia uno, cambia el otro. */}
                  {link.children && (
                    <div className="pointer-events-none invisible absolute left-1/2 top-full z-50 -ml-[9rem] pt-2 opacity-0 transition-opacity duration-200 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                      {/* El puente entre el link y el primer item: son 30px
                          muertos (los 8 del `pt-2` de este wrapper mas los 22
                          del `pt` de la lista) que el puntero cruza al bajar y
                          que, sin algo que sostenga el hover, cierran el menu a
                          mitad de camino. Va del ancho entero para tolerar la
                          bajada en diagonal, y no se come el click del primer
                          item porque termina justo donde el arranca. */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-auto absolute inset-x-0 top-0 h-[30px]"
                      />
                      {/* **Desde el 18/12 vuelve a ser una caja**, con un
                          filete dorado fino de borde (pedido de Sofía, después
                          de tres vueltas de velo difuminado; ver
                          `nav-dropdown-veil` en globals.css). Lo que sigue es
                          la historia de por qué fue velo. El margen ancho y el
                          `pb` grande que pedía la máscara ya no hacen falta.

                          El panel dejo de ser una caja (pedido de la clienta,
                          10/09: "seguimos viendo un cuadrado"). Ya no lleva
                          borde, ni radio, ni sombra, ni fondo propio: lo que lo
                          sostiene es el filete dorado del que cuelga y un velo
                          que se desvanece por los cuatro lados
                          (`nav-dropdown-veil`, ver globals.css, que explica por
                          que el fondo continua el degrade del navbar y por que
                          la mascara es imprescindible).

                          De ahi el ancho de 21rem para dos palabras: el ancho
                          de mas NO sobra, es el margen que se usa para
                          disolver los cantos. Angostarlo devuelve la arista.

                          Lo que se conserva del mockup de Julia: el azul de la
                          paleta, el filete dorado coronando el panel con el
                          rombo de 4 puntas centrado bajo el link, el titulo en
                          Domine dorado y los items separados por una linea
                          tenue — que ahora se apaga en las puntas en vez de
                          cruzar de lado a lado.

                          Desde la reunion del 04/09 el panel lleva SOLO
                          titulos: la descripcion de cada item salio a pedido de
                          la clienta.

                          El panel entra ademas subiendo 6px. El desplazamiento
                          va aca adentro y no en el wrapper, que tiene que
                          quedarse pegado al link (ver arriba). */}
                      {/* `pointer-events-none` en la lista y `auto` en cada
                          item: el `pb-[54px]` y el `px-[18px]` son el margen
                          que usa la mascara para disolver los cantos (ver
                          abajo), NO zona de menu. Capturando el puntero, esa
                          franja invisible de 54px mantenia el desplegable
                          abierto con el mouse bien lejos del ultimo item —
                          medido: el panel llegaba a y=234 y el texto terminaba
                          en y=180. El hover igual sube por los ancestros, asi
                          que el `group-hover` del `li` sigue funcionando. */}
                      <ul className="pointer-events-none relative isolate mt-1.5 w-[18rem] px-[18px] pb-[16px] pt-[14px] transition-[margin] duration-200 group-hover:mt-0 group-focus-within:mt-0">
                        {/* El velo va como elemento propio y no como fondo del
                            `ul` porque necesita salirse de su caja (`-bottom-10`)
                            y quedar DETRAS del texto. El `isolate` del padre lo
                            encierra: sin el, un z negativo se escapa del panel y
                            lo tapa el fondo de la pagina. */}
                        <span aria-hidden="true" className="nav-dropdown-veil" />
                        {/* El filete y el rombo son decoracion pura: van en
                            elementos vacios para que ningun lector de pantalla
                            los anuncie, igual que los filetes de
                            `SectionHeading`. */}
                        {/* El filete cruza todo el ancho pero solo esta opaco
                            en el tercio central: es la linea de la que cuelga el
                            menu, no el borde de una caja. */}
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(to_right,transparent,#f9d78f_38%,#f9d78f_62%,transparent)]"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute left-1/2 top-0 h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rotate-45 bg-primary-container shadow-[0_0_10px_rgba(249,215,143,0.55)]"
                        />
                        {/* Pedido de Sofia (24/09): sin sesion, los hijos de
                            Experiencias y Contenidos se ven pero no hacen nada
                            al pinchar — no es un candado sobre /viajes ni
                            /contenidos (que siguen siendo publicas), es sobre
                            el atajo del desplegable. Por eso `span` y no
                            `Link` con `preventDefault`: asi tampoco se puede
                            abrir en pestaña nueva ni copiar el link. */}
                        {/* El espejo del de arriba: cierra el menú sin
                            dibujar la base de una caja (ver
                            `nav-dropdown-veil`). */}
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-px bg-[linear-gradient(to_right,transparent,#f9d78f_38%,#f9d78f_62%,transparent)] opacity-70"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0 left-1/2 h-[5px] w-[5px] -translate-x-1/2 translate-y-1/2 rotate-45 bg-primary-container"
                        />
                        {link.children.map((child, i, todos) => {
                          const locked =
                            link.childrenRequireAuth && signedIn === false;
                          return (
                          <li key={child.href} className="pointer-events-auto relative">
                            {/* La linea entre opciones se apaga en las puntas:
                                una que cruzara entera volveria a dibujar filas
                                dentro de un rectangulo. El hover ya no pinta un
                                fondo (eso era, otra vez, una cajita): cambia el
                                dorado por la crema. */}
                            {locked ? (
                              <button
                                type="button"
                                aria-haspopup="dialog"
                                title={tg("hint")}
                                onClick={() => openGate(child.href)}
                                className="nav-dropdown-item flex w-full cursor-pointer items-center justify-center gap-2 px-1 py-[13px] text-center font-display text-base font-bold tracking-[0.03em] text-primary-container/60 transition-colors hover:text-primary-container"
                              >
                                {t(child.labelKey)}
                                <Lock size={12} aria-hidden="true" className="shrink-0" />
                              </button>
                            ) : (
                              <Link
                                href={child.href}
                                onClick={(e) => {
                                  if (e.detail > 0) e.currentTarget.blur();
                                }}
                                className="nav-dropdown-item block px-1 py-[13px] text-center font-display text-base font-bold tracking-[0.03em] text-primary-container transition-colors hover:text-primary"
                              >
                                {t(child.labelKey)}
                              </Link>
                            )}
                            {i < todos.length - 1 && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-x-[26%] bottom-0 h-px bg-[linear-gradient(to_right,transparent,rgba(249,215,143,0.35),transparent)]"
                              />
                            )}
                          </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="flex shrink-0 items-center justify-end gap-4 justify-self-end">
            {SHOW_LOCALE_SWITCH && (
              <LocaleSwitch className="hidden lg:flex" />
            )}
            {profile ? (
              profile.isAdmin ? (
                // El panel no vive bajo `[locale]`: este link NO se localiza
                // (`/en/admin` no existe), asi que va el `Link` de Next y no el
                // de next-intl. Mismo criterio que el resto de los links a
                // /admin.
                <NextLink
                  href="/admin"
                  className="hidden lg:inline-flex items-center gap-2 text-on-surface-variant hover:text-primary-fixed-dim transition-colors duration-300"
                >
                  {accountContent}
                </NextLink>
              ) : (
                <Link
                  href="/cuenta"
                  className="hidden lg:inline-flex items-center gap-2 text-on-surface-variant hover:text-primary-fixed-dim transition-colors duration-300"
                >
                  {accountContent}
                </Link>
              )
            ) : (
              // El `hidden` va en el wrapper, no en el CtaLink: su base trae
              // `inline-flex` y le gana a `hidden` por orden de la hoja.
              //
              // Pedido de la organización (23/09): Login y Registrarse como
              // dos acciones independientes, no una sola. `/cuenta` sin
              // `modo` ya es el formulario de login (ver `cuenta/page.tsx`).
              //
              // Pedido de Sofia (24/09): los DOS tienen que ser botones (antes
              // solo Registrarse lo era) y la circunferencia un poco mas chica
              // y delicada — de ahi `size="sm"` (borde de 1px y menos padding,
              // ver CtaLink). Login usa `tone="dark"`... no: el navbar es
              // azul, asi que se queda en `gold`, el tono normal sobre fondo
              // oscuro; lo que lo distingue de Registrarse es que va sin
              // relleno solido, mismo contorno fino que su vecino.
              <div className="hidden lg:flex items-center gap-3">
                <CtaLink href="/cuenta" size="sm" className="whitespace-nowrap">
                  {t("login")}
                </CtaLink>
                <CtaLink
                  href="/cuenta?modo=registro"
                  size="sm"
                  className="whitespace-nowrap"
                >
                  {t("signup")}
                </CtaLink>
              </div>
            )}

            <button
              onClick={toggleDrawer}
              className="lg:hidden active:scale-95 transition-transform"
              aria-label={t("openMenu")}
            >
              <Menu className="text-primary-fixed-dim" size={24} />
            </button>
          </div>
        </nav>
      </header>

      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[60] bg-[#02071f]/70 backdrop-blur-sm lg:hidden"
              onClick={() => setDrawerOpen(false)}
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              // El drawer usa el MISMO degrade que la barra de escritorio
              // (#05125a -> #0079b3, horizontal), no el `surface-container-low`
              // de la paleta base, que es un marron y no tenia nada que ver con
              // el navbar (reporte de Ignacio, 10/09). Va horizontal y no
              // vertical para que el panel se lea como una tajada de la misma
              // banda: vertical dejaria el celeste al pie, donde el dorado de
              // los links pierde contraste.
              className="fixed inset-y-0 left-0 z-[60] w-80 max-w-[85vw] bg-[linear-gradient(to_right,#05125a_0%,#0079b3_100%)] border-r border-primary-fixed-dim/25 shadow-2xl flex flex-col py-6 lg:hidden"
            >
              <div className="px-6 py-4 border-b border-primary-fixed-dim/20 flex justify-between items-center">
                <Link href="/" onClick={() => setDrawerOpen(false)}>
                  <Image
                    src={IMAGES.logo}
                    alt="Cosmic Eagle"
                    width={914}
                    height={267}
                    sizes="200px"
                    className="h-8 w-auto object-contain"
                  />
                </Link>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="text-primary-fixed-dim transition-colors hover:text-primary-container"
                  aria-label={t("closeMenu")}
                >
                  <X size={24} />
                </button>
              </div>
              <ul className="flex flex-col py-6">
                {NAV_LINKS.map((link) => {
                  const Icon = iconMap[link.icon];
                  const isActive = pathname === link.href;
                  // Mismo candado que el link padre de escritorio (pedido de
                  // Ignacio, 25/09): si los hijos estan bloqueados para
                  // invitados, tocar "Experiencias"/"Contenidos" tampoco tiene
                  // que navegar — sino se sorteaba el candado de los hijos
                  // yendo directo a la pagina desde el propio padre.
                  const parentLocked =
                    link.childrenRequireAuth && signedIn === false;
                  const rowContent = (
                    <>
                      {/* Mismo criterio que la barra de escritorio: el dorado
                          va en DEGRADE sobre el texto (`bg-clip-text`) y por
                          eso el icono se pinta aparte — con el color
                          transparente heredado, un SVG con `currentColor`
                          desaparece. La seccion activa se distingue con el
                          dorado claro entero, que es el extremo brillante del
                          mismo degrade. */}
                      <Icon
                        size={20}
                        className={
                          isActive
                            ? "text-primary-container"
                            : "text-primary-fixed-dim"
                        }
                      />
                      <span
                        className={`font-display tracking-[0.1em] font-semibold text-sm uppercase transition-[filter] duration-200 group-hover:brightness-110 ${
                          isActive
                            ? "text-primary-container"
                            : "bg-[linear-gradient(90deg,#f9d78f,#b3964b)] bg-clip-text text-transparent"
                        }`}
                      >
                        {t(link.labelKey)}
                      </span>
                    </>
                  );
                  return (
                    <li key={link.href}>
                      {parentLocked ? (
                        <button
                          type="button"
                          aria-haspopup="dialog"
                          title={tg("hint")}
                          onClick={() => {
                            setDrawerOpen(false);
                            openGate(link.href);
                          }}
                          className="mx-2 flex w-[calc(100%-1rem)] cursor-pointer items-center gap-4 px-4 py-3 text-left"
                        >
                          {rowContent}
                          <Lock size={14} aria-hidden="true" className="ml-auto shrink-0 opacity-70" />
                        </button>
                      ) : (
                        <Link
                          href={link.href}
                          onClick={() => setDrawerOpen(false)}
                          className="group mx-2 flex items-center gap-4 px-4 py-3 transition-transform duration-200 active:scale-[0.98]"
                        >
                          {rowContent}
                        </Link>
                      )}

                      {/* En el drawer no hay hover: los hijos que se
                          muestran van siempre indentados bajo el padre.
                          Mismo gate que en escritorio (ver arriba): sin
                          sesion, Experiencias y Contenidos se ven pero no
                          navegan. `hideChildrenOnMobile` saca del drawer los
                          desplegables que lo recargaban (pedido de la
                          organizacion, 25/09): sólo Experiencias conserva los
                          suyos ahí. */}
                      {link.children && !link.hideChildrenOnMobile && (
                        <ul className="mb-1 ml-[3.25rem] mr-2 flex flex-col border-l border-primary-fixed-dim/30 pl-3">
                          {link.children.map((child) => {
                            const locked =
                              link.childrenRequireAuth && signedIn === false;
                            return (
                              <li key={child.href}>
                                {locked ? (
                                  <button
                                    type="button"
                                    aria-haspopup="dialog"
                                    title={tg("hint")}
                                    onClick={() => {
                                      setDrawerOpen(false);
                                      openGate(child.href);
                                    }}
                                    className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left font-display text-sm tracking-[0.05em] text-primary-container/60 uppercase"
                                  >
                                    {t(child.labelKey)}
                                    <Lock size={12} aria-hidden="true" className="shrink-0" />
                                  </button>
                                ) : (
                                  <Link
                                    href={child.href}
                                    onClick={() => setDrawerOpen(false)}
                                    className="block px-3 py-2 font-display text-sm tracking-[0.05em] text-primary-container uppercase transition-colors hover:text-primary"
                                  >
                                    {t(child.labelKey)}
                                  </Link>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="mt-auto flex flex-col gap-4 px-6">
                {!profile && (
                  <div
                    className="flex flex-col gap-3"
                    onClick={() => setDrawerOpen(false)}
                  >
                    <CtaLink href="/cuenta" className="w-full py-4">
                      {t("login")}
                    </CtaLink>
                    <CtaLink
                      href="/cuenta?modo=registro"
                      className="w-full py-4"
                    >
                      {t("signup")}
                    </CtaLink>
                  </div>
                )}
                {/* El selector va al pie del drawer, no en la barra: ahi no
                    entra con el menu completo (ver el comentario del
                    breakpoint, arriba). */}
                {SHOW_LOCALE_SWITCH && (
                  <LocaleSwitch className="flex justify-center" large />
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      {gateModal}
    </>
  );
}
