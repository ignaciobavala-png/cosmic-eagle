# Bitácora de sesiones — Cosmic Eagle Journey

Historial cronológico de las sesiones de trabajo, movido acá el 2026-09-15 porque
`CLAUDE.md` había llegado a 170k caracteres (el tope de contexto son 150k) y se
cargaba entero en cada sesión.

**Cómo usarlo**: `CLAUDE.md` tiene el estado actual y las reglas que siguen
vigentes. Este archivo es el porqué: se consulta cuando hace falta saber **cómo
se llegó** a una decisión, no para arrancar a trabajar. Las sesiones nuevas se
agregan **acá**, al pie, no en `CLAUDE.md`.

---

### Sesión del 2026-08-05 — dónde retomar

Todo lo de abajo está **mergeado a `main` y deployado a producción** (verificado
contra el sitio en vivo). La rama `dashboard` quedó al día con `main`.

Entró: enum `trip_type` + desplegable Retiros/Ceremonias en el navbar, CRM en
`/admin/crm`, recuperación de contraseña por mail, favicon del águila.

**Lo primero al retomar — configurar los mails de auth en el dashboard de
Supabase.** Es lo único que quedó a medias a propósito: `/cuenta/recuperar` está
visible en producción pero **no manda nada** hasta tocar las plantillas y las
redirect URLs. Paso a paso completo en `docs/AUTH_EMAIL.md`. Ojo con el mailer
incluido: solo entrega a miembros de la organización de Supabase, así que sirve
para que pruebe Ignacio pero a la clienta no le llega — para eso hace falta SMTP
propio, que **no** depende de tener el dominio.

**A validar con Estela y Sofía** (todo anotado en `docs/CRM.md` §6):
- Los umbrales de Avanzado y Experto del CRM (hoy 10 y 20) están **inventados**:
  ella solo dio los tres primeros. Marcados como provisorios en `src/lib/crm.ts`
  y al pie de `/admin/crm`.
- La cuenta de ceremonias toma el máximo entre las aprobadas en la plataforma y
  las declaradas en el form de recurrente, para no clasificar como "nuevo" a
  quien viene ceremoniando por Google Forms.
- De dónde salen género, cargo y país (¿los carga el admin o se piden al
  registrarse?). Sin eso, dos de los cuatro ejes del CRM no existen.
- Cupones e invitaciones: documentados en `docs/CRM.md` §5, **sin implementar**.
  Bloqueado porque la plataforma no cobra.

### Sesión del 2026-08-06 — programa de ceremonias (MVP para la reunión)

Estela mandó una foto de la slide 6 de 8 del flyer que hoy reparten por
WhatsApp: "Programa" (grilla hora + actividad), el aporte en USD y un párrafo
con las condiciones de reserva. La foto está en `~/Descargas/retiros.jpeg`,
**fuera del repo**. Se implementó el MVP para mostrar en reunión que las
ceremonias se programan solas, aparte de los retiros:

- Migración `20260806153000_trip_program.sql`: `trips.schedule` (jsonb, array de
  `{time, activity}`, con CHECK de que sea array) y `trips.terms` (texto libre de
  las condiciones). **Elegido jsonb y no una tabla hija**: son ~6 filas que se
  editan siempre juntas desde el mismo form.
- `ScheduleEditor.tsx` en el admin: filas hora + actividad, agregar/quitar. Viaja
  al server action como **un solo campo** con el JSON serializado, y el action lo
  revalida con el mismo parser que usa la lectura (`src/lib/trip-schedule.ts`) y
  lo guarda ordenado por hora.
- `/viajes/[id]` muestra la sección "Programa" (se omite si no hay horarios) y el
  aporte + condiciones al pie del panel lateral.
- La home quedó partida en dos bloques por tipo (ver arriba).
- La ceremonia de prueba "Equinoccio Galactico" quedó cargada con el programa del
  flyer y pasó a ser de **un solo día** (`end_date = start_date`), que es lo que
  dice el flyer: 11:00 a 21:00. Mismo cambio en `supabase/seed.sql`.

**Ojo, el cobro sigue sin existir**: el flyer dice "pago del 50% para reservar
cupo" y la web sólo *muestra* esa condición como texto. Es la misma pared que
tiene bloqueados cupones e invitaciones (`docs/CRM.md` §5).

**A validar en la reunión**: si las condiciones (seña, reembolso) son iguales
para todos los viajes conviene sacarlas de `trips` y dejarlas fijas en la página;
hoy se cargan por viaje, que es lo flexible pero obliga a reescribirlas cada vez.
Faltan además las otras 7 slides del flyer para saber qué más comunican (qué
incluye, quién facilita, requisitos previos).

### Sesión del 2026-08-06 (bis) — el admin separa retiros de ceremonias

`/admin/viajes` era un único listado donde el tipo era un `<select>` al pie del
form, cuyo texto de ayuda decía "define en qué solapa aparece". Eso no
diferenciaba nada. Ahora:

- **Dos secciones en el nav**: `/admin/retiros` y `/admin/ceremonias`. Son dos
  `page.tsx` de tres líneas que comparten `viajes/TripsList.tsx` (mismo listado,
  filtrado por `type`). **La tabla sigue siendo una sola** y no hay que partirla:
  comparten fechas, cupo, portada, estado, solicitudes, revisión y CRM — separarla
  duplicaría RLS, las vistas `my_applications_*` y el panel de revisión.
- `/admin/viajes` quedó como redirect a `/admin/retiros`, para links viejos.
- **El tipo se elige antes del form y no se edita**: se entra por "Nueva
  ceremonia" (`/admin/viajes/nuevo?tipo=ceremonia`), viaja como hidden, y
  `updateTrip` **relee el tipo de la base e ignora el del form** — un retiro no
  se convierte en ceremonia por un campo oculto manipulado.
- `src/lib/trip-type.ts` centraliza etiquetas, rutas y copy por tipo. Antes
  `TYPE_LABEL` estaba copiado en tres archivos (admin, detalle público,
  `TripCard`); los tres consumen ahora `tripTypeLabel`/`isTripType`.
- El dashboard cuenta retiros y ceremonias por separado.

**Lo que falta y depende de la reunión** — el form todavía pide lo mismo para los
dos, y no debería:

1. **¿Una ceremonia es siempre de un día?** Si sí, se le pide una sola fecha más
   hora de inicio y fin (el flyer dice 11:00 a 21:00) y `end_date` se deriva. Hoy
   hay que poner la misma fecha dos veces y **no hay campo de hora**.
2. ~~**¿Un retiro contiene ceremonias adentro?**~~ **RESUELTO 2026-08-15**: sí las
   contiene (3 por retiro), pero **el conteo de experiencia es por viaje**: un
   retiro suma 1, no 3. Ellas quieren "un viaje" como parámetro. O sea que el
   cálculo de `/admin/crm` **ya era correcto** — no había bug.
3. ~~**¿El programa de un retiro va por jornada?**~~ **HECHO 2026-08-15**, ver la
   sesión de esa fecha más abajo.

También quedó pendiente de la lista anterior: "qué incluye" (traslado, comidas,
alojamiento) no existe como campo y es típico de retiro, no de ceremonia.

### Sesión del 2026-08-12 — multimedia y textos editables desde el admin

Nueva sección `/admin/multimedia`: la clienta y Sofía cambian imágenes y textos
de las páginas públicas sin tocar código. Detalle completo en `docs/MULTIMEDIA.md`.

- **El código declara qué slots existen** (`src/lib/site-content.ts`), la tabla
  `site_content` guarda solo overrides. Sección nueva = agregar entradas al
  registro, sin migración ni tocar la UI del admin. Sin fila, renderiza el asset
  del repo.
- Bucket `site-assets` (escritura solo admin) + compresor a WebP en el browser
  (`src/lib/compress-image.ts`) — el punto 1 de "lo próximo" que estaba pendiente,
  hecho acá. Falta aplicarlo también al input de portada de viajes.
- **`updateTag` y no `revalidateTag`**: en Next 16 el segundo pide un `profile` y
  sirve el valor viejo mientras revalida. Acá la clienta guarda y mira enseguida.
- La lectura usa un cliente **sin cookies**: `unstable_cache` no admite `cookies()`
  adentro del scope cacheado.
- **Colores: decidido NO hacer editor libre.** Si hace falta, presets de paleta
  completos en código, no ~50 pickers. Razonamiento en `docs/MULTIMEDIA.md`.

Verificado: build de producción, render público con los valores por defecto, y
las policies (probadas con `set role`: `anon` y un usuario logueado no admin no
pueden escribir; el admin sí, y el trigger registra el autor). **Sin verificar
end-to-end**: el guardado desde el panel logueado (subir imagen, ver el cambio en
el sitio) — requiere iniciar sesión, que la hace Ignacio.

Lo próximo, en orden:

0. **Adaptar el form por tipo**, con las tres respuestas de arriba.
1. **Compresor a WebP del lado del cliente** en el input de portada del admin. **No es por storage** (el free tier de Supabase aguanta ~200 viajes con el tope de 5MB): es porque `next/image` transformando un PNG de 5MB en frío cuelga la primera visita, justo la que hace la clienta al revisar el viaje que acaba de cargar. Canvas nativo, sin dependencias. **Antes de escribirlo, leer el skill `client-side-image-compress` de brain-data**: ya tiene la implementación resuelta (`compressImage()`), incluidos los dos detalles que se hacen mal solos — la orientación EXIF (las fotos de celular salen rotadas) y el fallback al original si `toBlob` falla. De yapa, pasar por canvas borra el EXIF, incluida la geolocalización.
2. Rediseñar las 3 secciones mock que quedan de la home: `AboutSection` (el asset `ICONO_ABOUTSECTION.png` es el único de la entrega de Julia sin convertir ni usar), `EbookSection` y `TestimonialsSection` — esta última es la que pide construir P7. En testimonios y en "Nuestra Esencia" **nuestro contenido es mejor que el del mockup** (personas reales vs. maqueta): se toma la forma de Julia, se conserva nuestro texto.
3. `/preparacion`, que con las primitivas ya construidas es composición pura.
4. ~~`/contenidos` de verdad~~ **HECHO 2026-08-18**, ver `docs/CONTENIDOS.md`. Falta el contenido en sí: la clienta tiene que cargar los artículos.

CTAs muertos que quedan: "Comprar Ahora" del e-book (no hay ruta ni checkout) y "Leer Más" de `AboutSection` (probablemente vaya a `/nosotros`).

Decisiones tomadas sola que hay que validar: el CTA **"Unirme al círculo"** del navbar apunta a `/cuenta?modo=registro` (con sesión se reemplaza por el avatar). El texto es de Julia pero **promete comunidad, que está fuera de alcance** (`docs/CONTEXT.md` §6) — confirmar con ellas. Los links del footer sin ruta (Blog, E-book, Privacidad, Términos, Soporte) se pintan apagados en vez de linkear a `#`.

No urgente pero pendiente: `/preparacion` no existe todavía.

### Sesión del 2026-08-15 — el boceto de Sofía, programa por jornada y Resend

**Sofía mandó la estructura completa del sitio con todos los textos**:
`web-cosmic-journey-ES.md`, en `~/Descargas`, **fuera del repo**. Es el documento
más importante que entró hasta ahora. Traducción de nombres:

| Sofía | Nosotros |
|---|---|
| Sesiones Cósmicas (1 día) | `type = ceremonia` |
| Viajes Cósmicos (1 semana) | `type = retiro` |

Trae en anexos los **textos completos de FAQs** (dos juegos, uno por tipo) y de
**Privacidad y Confidencialidad**. ~~Eso ya no hay que pedirlo~~ — **CORREGIDO el
02/09: el archivo se perdió** (vivía en `~/Descargas`, que quedó vacía, y nunca
se copió al repo). Hay que pedirlo de nuevo. Ver `docs/FAQS.md` §2.

**Ojo con el nombre "Viajes"**: hoy `/viajes` es el paraguas de los dos tipos. En
el vocabulario de Sofía, "Viaje Cósmico" nombra **solo al retiro**. Si se adopta su
nomenclatura, el paraguas se queda sin nombre — hay que decidir (`/experiencias`,
o partir en dos rutas). Sin resolver.

Lo que confirmó Ignacio de ese documento:

- **El conteo de experiencia es por viaje.** Un retiro tiene 3 ceremonias adentro
  pero suma 1 al historial. El CRM ya lo hacía bien.
- **El "código de acceso" queda EN REVISIÓN, no implementar.** Consulta escrita
  para Sofía en `docs/consulta-sofia-acceso.txt`. Lo que sí se sabe: postularse ya
  exige sesión (`viajes/[id]/solicitar/page.tsx`), así que el token siempre cae
  sobre una cuenta que existe — **no es un login alternativo**. La duda es si
  aporta algo por encima del botón "aprobar" que ya está en `/admin/solicitudes`.
- **El cobro sigue sin resolverse.** Hay charla con la clienta la semana del
  17/08 para presentarle opciones. Sigue bloqueando cupones, invitaciones y la
  seña del 50%.

**Programa por jornada (hecho).** Migración `20260815104000_trip_schedule_by_day.sql`
(solo el comment: **no hubo datos que migrar**). `ScheduleItem` pasó a
`{day, time, activity}`:

- `day` = número de jornada, 1 = `start_date`. `null` en ceremonias, que siguen
  siendo la lista plana de horas de siempre.
- `time` es opcional **solo** cuando hay `day`: un retiro tiene jornadas que son
  "Integración" a secas.
- Los items viejos `{time, activity}` siguen siendo válidos y se leen como jornada
  nula — por eso no hubo que tocar ningún viaje cargado.
- **La fecha de cada jornada no se guarda, se deriva** de `start_date`
  (`formatScheduleDay` en `format.ts`). Guardarla dejaría el programa desfasado en
  cuanto se corra la fecha del viaje.
- `ScheduleEditor` se bifurca por tipo: el retiro suma la columna Día con la fecha
  derivada debajo, y las filas nuevas heredan la jornada de la anterior.
- `start_date` en `TripForm` pasó a **controlado** para que esa fecha siga al campo.

**Resend integrado, pero no manda nada todavía.** Ver `docs/EMAIL.md`. Faltan las
tres cosas de ahí; la primera es el DNS. `sendEmail` sin `RESEND_API_KEY` loguea y
devuelve `not_configured`, no falla.

**Son dos canales distintos y se confunden fácil**: los mails de *auth* (reset de
clave) los manda Supabase por SMTP, los de la *app* (aprobación) salen por el SDK
de Resend. Misma cuenta, configuración separada.

Cuatro decisiones que parecen rebuscadas y **no hay que "limpiar"** (salen de las
skills `react-email-resend` y `email-boton-fondo-blanco-mobile` de brain-data):
cliente lazy (a nivel de módulo **tumba el build de Vercel**, no solo el mail),
`sendEmail` que nunca lanza, fondos con atributo `bgcolor` en `<table>` además del
CSS (`bgcolor` **no existe** en los tipos de `<td>`), y metas `color-scheme` en el
`<Head>`. Detalle completo en `docs/EMAIL.md`.

**El dominio `cosmiceaglejourney.com` ya existe** (verificado por DNS): Cloudflare
+ MX de Google Workspace + un A a `5.181.161.73`, que es **el sitio viejo que este
proyecto reemplaza**.

- **Mandar mails NO depende del cutover**: se verifica un subdominio
  (`mail.cosmiceaglejourney.com`) con TXT/DKIM propios, sin tocar el A ni el MX
  raíz. El sitio viejo y el correo de ellas siguen intactos.
- Fusionar el SPF si ya hay un `v=spf1` de Workspace: DNS respeta **uno solo**.
- **El acceso al Cloudflare es el camino crítico** — misma llave para el mail ahora
  y para mudar el sitio después. Pedirlo temprano.
- Antes del cutover hace falta la **lista de URLs del sitio viejo** para redirigir
  las indexadas (`redirects` en `next.config.ts`).
- `docs/AUTH_EMAIL.md` decía "no hace falta el dominio, alcanza una casilla suelta":
  **corregido**, eso no aplica a Resend, que exige dominio verificado.

Lo próximo de este hilo, en orden:

1. **Campos nuevos de `trips`** que pide el documento y no existen: país y ciudad
   separados (hoy `location` es texto libre), **categoría** (mujeres / hombres /
   mixto / avanzados), horarios de inicio y fin, tipo de establecimiento, qué
   incluye, ubicación/mapa, llegadas y salidas, qué llevar, política de cancelación.
2. **FAQs y Privacidad**, que ya vienen escritas en los anexos.
3. Cablear `sendEmail` a `reviewApplication`, cuando esté el DNS.

**Sin verificar end-to-end** (requiere sesión, la hace Ignacio): cargar un retiro
con programa por jornada desde el panel y verlo en la página pública.

### Sesión del 2026-08-18 — flujo de inscripción de Sofía, mail de aprobación y casilla interna

Sofía mandó `flujo-inscripcion-cosmic-eagle.md` (en `~/Descargas`, **fuera del
repo**): los 9 pasos del proceso manual de inscripción que hoy hacen por WhatsApp.
Comparación completa contra el código en **`docs/FLUJO_INSCRIPCION.md`**, que además
cruza ese documento con el boceto de estructura (`web-cosmic-journey-ES.md`, que **no
es nuevo**, entró el 15/08). Resumen: coinciden 2 de 9 pasos, faltan 5 enteros
(pago, saldo, preparación, consentimiento, logística, integración) y **el orden no
es el mismo** — en su proceso el pago va antes del formulario de salud.

Dato que sale del cruce: el anexo de Privacidad aclara que el **código de acceso es
un gate de contenido por nivel de experiencia**, no un login ni un reemplazo del
botón "aprobar". Responde en parte `docs/consulta-sofia-acceso.txt`.

Implementado (ver **`docs/NOTIFICACIONES.md`**):

- **El mail de aprobación quedó cableado.** `reviewApplication` manda
  `SolicitudAprobada` sólo en la transición a `approved` (relee el estado anterior
  para no remandar), después del update y sin poder tumbar la aprobación. **Sigue
  sin salir hasta verificar el dominio en Resend**, pero ahora el "no salió" se
  registra en la casilla interna en vez de morir en los logs de Vercel.
- **Casilla de avisos internos**: migración `20260818130000_admin_notifications.sql`,
  campanita con contador en el nav y `/admin/notificaciones`. Tres tipos:
  solicitud nueva, solicitud que **requiere revisión manual** por salud, y mail
  fallido. Los dos primeros los escribe un **trigger `security definer`** (el
  postulante no puede escribir en esa tabla), el tercero el código.
- La regla de "requiere revisión manual" (`health_condition || substance_use ||
  trauma`, o `new_treatment`) ahora está escrita **dos veces**: en el trigger y en
  `needsManualReview` del detalle. Están comentadas cruzadas; si cambia una, cambia
  la otra.

Verificado: build de producción, trigger probado con inserts reales (los dos tipos,
con y sin banderas) y borrados después, RLS probada con `set role` (`anon` y usuario
no admin ven cero filas), advisors sin novedades. **Sin verificar end-to-end**
(requiere sesión, la hace Ignacio): ver la campanita y marcar leído desde el panel.

### Sesión del 2026-08-18 (bis) — experiencias 2026 cargadas y estándar de portadas

**Las 6 experiencias del flyer están cargadas** con precio, descripción, programa y
condiciones. Análisis del texto, decisiones y lo que quedó pendiente en
**`docs/EXPERIENCIAS_2026.md`**. Lo que hay que recordar: Santiago se partió en dos
ceremonias (3 y 4 de octubre son dos flyers distintos), el precio de Santiago es una
**conversión aproximada de CLP a USD** que hay que confirmar, y quedaron dos viajes
en `open` **sin ningún dato** porque no están en el documento (Ceremonia en Tulum
del 7/11 y Ceremonia en Santiago del 5-6/12).

**Estándar de portadas** (ver **`docs/PORTADAS.md`**): una sola imagen, guardada en
16:9, recortada desde el centro por cada uso — 4:3 en la tarjeta, 21:9 en el banner
del detalle. De ahí sale la regla de la **zona segura: el 75% central de los dos
ejes**, que el form del admin dibuja sobre la preview.

- `src/components/ui/TripCover.tsx` es **la única pieza que decide el recorte**.
  Antes la tarjeta y el banner tenían cada uno su markup y su alto, y por eso se
  veían distintos.
- Los altos van por `aspect-ratio` y **no en píxeles**: con alto fijo el recorte
  cambia con el ancho del viewport.
- El recorte se hace **al subir** (`compressImage(file, maxPx, aspect)`, tercer
  parámetro nuevo), no al mostrar: lo que la clienta ve en la preview es
  literalmente lo que se guarda. Esto cierra el punto 1 de "lo próximo" del 12/08.
- El banner del detalle pasó de `<img>` a `next/image` con `priority`: era la
  imagen más grande de la página y la única sin optimizar.

**UX del panel**: el nav de secciones pasó de fila horizontal a **desplegable**
(con siete secciones ya no entraba, y abajo de `xl` caía a una segunda fila con
scroll que escondía secciones sin avisar). `/admin/multimedia` pasó a **acordeón**
(`<details>` nativo, sin estado de React) y sumó la sección **"Portadas de
viajes"**: se sube la portada de cualquier viaje sin entrar a editarlo. Es la única
sección del panel que no sale del registro de slots — vive en `trips.image_url`.
Las dos pantallas que suben portada comparten `src/lib/trip-cover.ts`.

**Sin verificar end-to-end** (requiere sesión, la hace Ignacio): el desplegable, el
acordeón y subir una portada desde Multimedia.

### Sesión del 2026-08-18 (ter) — contenidos editables, portales que giran y una prueba de fondo revertida

Todo lo de abajo está **mergeado a `main` y deployado a producción**.

#### 1. `/contenidos` dejó de ser mock

Nueva sección `/admin/contenidos`: la clienta carga artículos (título, bajada,
portada, categoría, texto) y salen publicados en `/contenidos` y
`/contenidos/[slug]`. Detalle y decisiones en **`docs/CONTENIDOS.md`**.

- Migración `20260818160000_articles.sql`: tabla `articles` + enums
  `article_category` (biblioteca / ciencia / testimonios, las tres del hub de
  `docs/CONTENT_MAP.md`) y `article_status` (draft / published).
- **El borrador no sale de la base**: la policy pública es
  `using (status = 'published')` y el admin ve todo por una segunda policy. Es a
  propósito distinto de `trips`, donde el filtro de borradores lo hace cada
  página y hay que acordarse en cada ruta nueva.
- **No es `site_content`**: ahí el código declara cuántos slots hay; acá la
  cantidad de artículos la decide la clienta. Lo que sí es slot es el hero de
  `/contenidos` (imagen + título + bajada), que se edita desde Multimedia.
- `published_at` lo **sella el trigger** la primera vez que se publica y no se
  vuelve a tocar: corregir una coma de un texto viejo no debería mandarlo arriba
  del listado.
- El cuerpo es **texto plano con dos reglas** (línea en blanco = párrafo, `## ` =
  subtítulo) y se renderiza como texto dentro de `<p>`/`<h2>`. Nada de HTML del
  formulario: no hay sanitizador en el proyecto y sería un XSS almacenado.
- Las portadas van al bucket `site-assets` bajo `articles/`, recortadas a 16:9 en
  el browser con el mismo `compressImage` de las portadas de viaje.
- `ContentSection.tsx` y `CONTENT_CARDS` **borrados**: eran las tres tarjetas mock
  que ocupaban la página.

Esto **contradice a propósito** una decisión vieja de `docs/CONTENT_MAP.md`
("Biblioteca y Ciencia Almática no llevan backend todavía, un archivo de
constantes alcanza"): lo que cambió no es la cantidad de material sino el
requerimiento — cargar contenido sin tocar código ni deployar. Anotado también
allá.

#### 2. Los portales de la home giran solos

`PortalsSection` ya animaba, pero solo al tocarlo. Ahora rota en círculo cada 5s.

- Se frena mientras el puntero está encima o el foco adentro (`onFocusCapture`,
  porque el foco cae en los botones y no en el contenedor), cada avance o click
  reinicia la espera, y `prefers-reduced-motion` corta el giro automático.
- El óvalo que cambia de lado al cerrar la vuelta **no se desliza por el medio**:
  se repone del otro extremo con un fundido (`x: { duration: 0 }` + keyframes de
  opacidad). Con click suelto casi no se notaba; girando solo pasaba cada vuelta.
- **Ojo**: la posición anterior se guarda como **estado**, junto al índice
  activo, y no en un `useRef`. Se lee durante el render para saber quién cambió
  de lado, y leer un ref ahí rompe la pureza del render — el lint del compilador
  de React lo rechaza con "Cannot access refs during render". Es el mismo error
  al que se va cualquiera que quiera comparar "valor anterior vs actual".

#### 3. La foto de "Sobre Cosmic Eagle" se edita desde Multimedia

Era la única imagen grande de la home clavada en `IMAGES`. Slot nuevo
`home.about.image` (recorte 1:1, el contenedor es cuadrado); `AboutSection`
recibe la imagen por props, como `PortalsSection`, porque es cliente por Framer
Motion. Sin migración: el registro de slots vive en el código.

De paso pasó de `<img>` a `next/image`. El wrapper nuevo alrededor del
`<Image fill>` **no sobra**: un absoluto se posiciona contra la caja de padding,
así que sin él la foto tapaba el `p-2` del marco de vidrio.

#### 4. Fondo animado: probado en producción y revertido

Se probó reemplazar el degradé vertical fijo del `body` por uno diagonal animado
(`#001f5c → #0066cc → #00ccff`, ciclo de 15s). Se pusheó a producción a pedido,
no gustó, y se revirtió en el commit siguiente — `globals.css` quedó byte a byte
como estaba. El intento está en el commit `949d6d2` por si se retoma la idea del
movimiento: lo que hay que resolver ahí es el pico de `#00ccff`, que deja sin
contraste al texto claro del sitio durante esa fase del ciclo.

#### Verificado y sin verificar

Verificado: build de producción en cada paso, `tsc` y lint limpios en lo tocado,
y las policies de `articles` probadas con `set role` — `anon` y un usuario
logueado no admin ven solo los publicados y no pueden escribir; el admin ve
borradores, escribe, y el trigger registra autor y sella la fecha de publicación.
Advisors sin novedades. Filas de prueba borradas.

**Sin verificar end-to-end** (requiere sesión de admin, la hace Ignacio): cargar
y publicar un artículo con portada desde el panel, subir la foto nueva de "Sobre
Cosmic Eagle", y ver el carrusel girando en el sitio en vivo.

### Sesión del 2026-08-19 — el modelo de datos de la inscripción en dos etapas

Migración `20260819180444_two_stage_applications.sql`, aplicada y verificada contra
producción. Sale del orden que confirmó Ignacio (`docs/FLUJO_INSCRIPCION.md`):

```
registro → filtro corto → revisión de Estela → pago
        → formulario de salud extenso → consentimiento → logística
```

`applications_first_time` / `applications_returning` eran **alternativas** (se elegía una
según el historial). Ahora son **etapas**:

```
applications                 filtro corto + estado + revisión + pago
  ├─ health_form_first_time  el extenso, posterior al pago
  └─ consents                sin UI todavía
```

- **Se eligió padre + hijos y no "una fila que se completa"** por seguridad: cada etapa es
  un INSERT nuevo, así que el postulante nunca necesita UPDATE sobre una fila con datos
  médicos. La otra opción obligaba a abrir ese UPDATE y blindarlo con grants por columna.
- Se dropearon las tablas viejas en vez de migrarlas: estaban en **cero filas**.
- **Ojo, el revoke de UPDATE también alcanza al admin**, que es `authenticated` como todos:
  `revoke update on applications` lo dejó sin poder aprobar hasta devolverle por `grant
  update (status, reviewed_by, reviewed_at, payment_status, paid_at, payment_reference)`.
  Efecto lateral bueno: las respuestas del filtro son inmutables para todo el mundo.
- El insert de la etapa 2 lo autoriza `private.owns_approved_application()`
  (`security definer`): chequear la propiedad exige leer `applications`, donde el
  postulante no tiene SELECT. Mismo patrón que `is_admin()`.
- **`consents` y `admin_notifications` perdieron el par de FKs + CHECK** y ahora cuelgan de
  un solo `application_id`. Ese par se filtraba a todos lados (el `[type]` de la ruta del
  admin, el CRM, el dashboard).
- La vista `my_applications` reemplaza a las dos `my_applications_*` y suma
  `payment_status`, `is_first_time`, `health_form_submitted` y `consent_submitted`. Sigue
  siendo `security_invoker = false` (el advisor `lint 0010` la marca a propósito, igual que
  a las dos anteriores) y **revocada para `anon`**.
- **No existe `health_form_returning`**: con el filtro cubriendo lo que pedía Viajer@s, un
  recurrente no tiene etapa 2 conocida. Si aparece, es una tabla hermana.
- Dos triggers de aviso en vez de uno: uno con el filtro (lo que Estela revisa) y otro con
  el formulario extenso, que llega **después** de aprobar. Ver `docs/NOTIFICACIONES.md`.

En el código: `ScreeningForm` (etapa 1) y `HealthForm` en `/viajes/[id]/salud` (etapa 2)
reemplazan a `ReturningForm`/`FirstTimeForm`; `/viajes/[id]/solicitar` pasó a ser también
la pantalla de estado y dice el paso siguiente; `/admin/solicitudes/[type]/[id]` quedó en
`/admin/solicitudes/[id]`, con el formulario de salud abajo del filtro; `PaymentControls`
es nuevo (Estela marca el pago a mano). Dashboard, CRM y `/cuenta` pasaron a la tabla única.

**El pago sigue sin pasarela**: es el único escalón del flujo que la web no hace, y ahora
se nota más porque es el que habilita la etapa 2. `payment_status` tiene `waived` para las
invitaciones y cupones de `docs/CRM.md` §5.

~~**Las preguntas del filtro son provisorias**~~ — **CERRADO el mismo día**, ver abajo.

Verificado: `tsc`, lint (los 2 errores de `multimedia/SlotEditor.tsx` son previos y no se
tocaron), build de producción, y el flujo entero probado con `set role` sobre la base real
— insert del filtro, invisibilidad de la tabla base para el propio postulante, update
bloqueado, etapa 2 rechazada antes de aprobar y aceptada después, otro usuario rechazado,
`anon` sin acceso a la vista, índice único parcial, y los dos triggers escribiendo el
aviso. Filas de prueba borradas (todo volvió a cero).

**Sin verificar end-to-end** (requiere sesión, la hace Ignacio): postularse desde el sitio,
aprobar y marcar el pago desde el panel, y completar el formulario de salud.

### Sesión del 2026-08-19 (bis) — el filtro corto quedó con el texto real de Sofía

Sofía contestó `docs/consulta-sofia-filtro-corto.txt` (la respuesta textual quedó pegada al
pie de ese archivo). Migración `20260819194408_screening_questions_sofia.sql` + reescritura
de `ScreeningForm.tsx`. Detalle en `docs/FLUJO_INSCRIPCION.md` §"El filtro corto definitivo".

- **Lo que más importa no es el texto: el encuadre es INFORMATIVO, no excluyente.** *"Nada
  de lo que nos cuentes cierra la puerta de entrada"*. O sea que no hay ni va a haber
  rechazo automático: marcar una casilla sube la solicitud al tope de la casilla de avisos
  y decide Estela. Eso confirma lo que el código ya hacía — no hubo que cambiar la lógica.
- Las tres preguntas reemplazan a `new_treatment` / `stress_anxiety` (las de Viajer@s, que
  estaban puestas como provisorias): ahora son `serious_illness` (enfermedad grave),
  `mental_health_treatment` (tratamiento psiquiátrico o psicológico, actual o pasado) y
  `current_medication` (medicación en curso, incluidos suplementos y hierbas), cada una con
  su `_detail`, **obligatorio cuando la respuesta es sí**.
- Se dropearon las columnas viejas en vez de migrarlas: la tabla seguía en **cero filas**.
- `stress_anxiety` salió del filtro (la pregunta 2 lo cubre); sigue en el formulario extenso.
- **El encuadre y las tres preguntas son copy de la clienta, literal** — está en tuteo, a
  diferencia del voseo del resto del sitio, y no se reescribe sin consultar.
- El trigger `private.notify_new_application` y `needsManualReview` marcan ahora las tres.
  Siguen siendo la misma regla escrita dos veces, comentadas cruzadas.
- **Sigue una sola pregunta sin responder de la consulta**: si el teléfono debería ser
  obligatorio en este primer paso. Hoy es opcional.

Verificado: `tsc`, build de producción, y el trigger probado con un insert real (marcó las
dos banderas correctas); fila de prueba borrada, todo volvió a cero. Advisors sin novedades.

### Sesión del 2026-08-20 — la home rediseñada (rama `home_rediseño`, sin mergear)

Julia entregó el rediseño completo de la home. Está implementado entero en la rama
**`home_rediseño`**, verificado en local y **sin pushear** — no hay nada en producción.
Mapa, plan, decisiones y lo que queda abierto en **`docs/HOME_REDISENO.md`**.

La home pasó a ser **puramente narrativa**: hero de imagen pura con zoom lento → frase
manifiesto partida en dos → bloque dorado "La humanidad" → cuatro promesas sobre imagen →
"Voces de Luz" → banner de cierre → banda dorada → footer a 3 columnas.

Lo que hay que recordar de esta sesión:

- **Los viajes salieron de la home** (decisión de Ignacio). Viven en `/viajes`, cada uno en
  su tipo. Efecto lateral bueno: la home dejó de consultar `trips` y **volvió a ser
  prerender estático** (`○`), se sirve del CDN y no gasta egress.
- **"Experiencias" reemplaza a "Viajes" en el navbar**, lo que cierra el problema de
  nomenclatura abierto el 15/08. **Cambia la etiqueta, NO la ruta**: `/viajes` sigue igual,
  sin redirect.
- **Entrega en dos carpetas, `EXAMPLE` (con texto) y `PRODUCCION` (sin texto)**, fuera del
  repo. La regla que salió de ahí: **Julia exporta solo la capa de fondo**; texto, botones,
  cards y avatares se rehacen en HTML. Un texto quemado en el WebP no se edita, no se
  traduce, no se indexa — y la frase manifiesto directamente no se podría animar. Única
  excepción, el logotipo.
- **Tres de los siete assets resultaron ser degradés, no arte**: "La humanidad", la banda
  dorada y el fondo del footer se hacen con `linear-gradient` (pesan cero y no se pixelan).
  Los extremos del dorado son `#f9d78f` y `#b3964b`, o sea el token `primary-container` y
  la base del `glass-card`: Julia trabajó dentro de la paleta. La geometría sagrada va en
  SVG. **Arte real hay cuatro**: hero, la máscara de la frase, cuatro promesas y el cierre —
  7,42 MB de PNG quedaron en 738 KB de WebP.
- **Ojo con los `z-index` negativos en secciones con imagen de fondo.** `body` pinta su
  degradé **después** de los descendientes de z negativo del contexto raíz (y `body::before`,
  el campo de estrellas, ya vive en `z-index: -1`), así que un `-z-10` deja la imagen tapada
  por el fondo de la página. Va envoltorio en `z-0` y contenido en `z-10`.
- **`cuatro-promesas.webp` y `voces-de-luz.webp` son la misma composición partida en dos
  slides**: apiladas repetían el reflejo dorado con una costura recta. `voces-de-luz.webp`
  quedó **sin usar**.
- **El zoom del hero va en CSS y no en Framer Motion**: así la sección sigue siendo Server
  Component y no arrastra JS para animar la imagen del LCP. `transform-origin: center 28%`,
  porque desde el centro le comía la cabeza a la figura.
- **El grupo "Inicio" del registro de slots se reescribió.** Queda **una fila huérfana en
  `site_content`**: `home.about.image`, la foto de "Sobre Cosmic Eagle" del 18/08 — esa
  sección no existe en la home nueva. No se borró: si el bloque se muda, el slot vuelve y la
  foto reaparece.
- **`HeroSection` se borró**; `renderTitle` se mudó a `PageHero`.
- **Quedaron cinco componentes sin uso** (`PortalsSection`, `AboutSection`, `EbookSection`,
  `TripsSection`, `ContentSection`), a la espera de decidir cuáles se mudan y cuáles se
  borran.
- Primitivas nuevas en `src/components/ui/`: `ImmersiveHero`, `QuoteBand`, `LightSection`,
  `ImageStatements`, `GoldDivider` y **`SectionHeading` (P7)**, que era la única primitiva
  del sistema que faltaba desde la entrega original de Julia.

**Sin verificar end-to-end** (requiere sesión de admin): que `/admin/multimedia` liste los
slots nuevos y que subir una imagen desde ahí cambie la home.

### Sesión del 2026-08-20 (bis) — el navbar de producción

Julia mandó `navbar.png` (en `~/Descargas`, **fuera del repo**), la pieza que faltaba del
rediseño. Detalle en `docs/HOME_REDISENO.md` §8.d.

- **El navbar dejó de ser vidrio oscuro**: es una banda **opaca** con degradé horizontal
  `#05125a → #026fab` (plano hasta el 31% del ancho). Va en CSS, como el footer y "La
  humanidad" — el asset no se guarda.
- Al ser opaco, el hero ya no le pasa por debajo: **todos los `main` llevan
  `pt-16 lg:pt-21`**, incluida la home, que era la única sin offset. Si aparece una página
  nueva, ese `pt` va sí o sí o el navbar le tapa el arranque.
- La barra pasó a 84 px en escritorio (`h-16 lg:h-21`) y el logo a `h-9 lg:h-14`.
- Se sacaron los oscurecidos superiores de `ImmersiveHero` y `PageHero`: existían para que
  el navbar translúcido fuera legible sobre la imagen y ahora sólo dejaban una banda oscura
  abajo del azul.

- **"Voces de Luz" recuperó el fondo `voces-de-luz.webp`**, que había quedado sin usar: sin
  imagen la sección caía en el tramo negro del degradé del `body`. El polvo dorado del
  slide (el que se repetía con el pie de "Cuatro promesas") se clipea corriendo el
  envoltorio un 30% arriba de la sección. Detalle en `docs/HOME_REDISENO.md` §8.e.
- **El hero de la home va `object-top`**, no centrado: en 1920×870 la caja queda más
  apaisada que la foto y `cover` centrado le cortaba la cabeza a la figura, que está pegada
  al borde superior de la imagen. Anclado arriba el recorte cae todo en el pie.

Verificado: `tsc`, lint, build de producción (la home sigue `○`) y capturas reales de
`/` y `/nosotros` en 1440×900, 1920×870, 2560×1100 y 390×844.

**El rediseño está en producción desde el 21/08.** La rama `home_rediseño` se mergeó a
`main` con merge commit (`ac833ba`), se pusheó y se borró: `main` es de nuevo la única
rama. El sitio en vivo (`https://cosmic-eagle.vercel.app`) sirve la home nueva; `/`,
`/nosotros`, `/viajes`, `/contenidos` y `/cuenta` responden 200 y una ruta inexistente
404. Estado completo de la rama y lo que quedó abierto en `docs/HOME_REDISENO.md` §10.

**Lo primero al retomar** — dos verificaciones que piden sesión de admin y quedaron
pendientes a propósito (las hace Ignacio):

1. Que el grupo "Inicio" de `/admin/multimedia` liste los slots nuevos de la home y que
   subir una imagen desde ahí la cambie en el sitio.
2. Las que venían de antes: la campanita de avisos, el acordeón de Multimedia y subir una
   portada de viaje desde ahí.

Y **cuatro componentes quedaron sin uso** (`PortalsSection`, `AboutSection`, `EbookSection`,
`TripsSection`), con sus cuatro entradas de `IMAGES` y dos assets de 8 KB que terminaron
resueltos en CSS. No se borraron a propósito: la decisión de §9 del doc puede mudarlos a
`/preparacion` o a otra página.

### Sesión del 2026-08-27 — Julia entrega el diseño en HTML (rama `refactoring`)

**Julia ahora trabaja con Claude y entrega código, no imágenes.** Llegaron
`HOMEPAGE.html`, `EXPERIENCIAS.html` y `NOSOTROS.html` (en `~/Descargas`, **fuera
del repo**), autocontenidos y con sus propios comentarios explicando los bugs que
ya resolvió. Análisis del encaje, mapa de secciones y estado en
**`docs/REDISENO_JULIA_HTML.md`**.

Las tres páginas están volcadas. La paleta coincide casi exacta con los tokens
(`#F9D78F`, `#B3964B` y `#FFF6EB` son `primary-container`, la base del
`glass-card` y `primary`), así que el trabajo fue de composición, no de sistema.

- **`/nosotros`**: hero a pantalla completa → cuatro palabras sobre **crema** →
  Nuestro enfoque → Nuestro propósito → frase sobre imagen → relato sticky →
  cierre. Primera franja de fondo claro del sitio (`CreamSection`).
- **`/viajes`**: dejó de ser grilla con filtros. Dos bloques narrativos, uno por
  tipo, con calendario desplegable en panel dorado y banda de testimonios, más
  "Salud y Seguridad". El desplegable del navbar apunta a `#sesiones` y
  `#viajes`: **eso reemplaza al `?tipo=`**.
- **Home**: hero → frase manifiesto → relato que se destila con el scroll →
  calendario → frase sobre imagen → propósito → panel doble → Voces de Luz →
  Tecnología del Alma → cierre. Salen `QuoteBand`, `HumanitySection`,
  `ImageStatements` y `GoldDivider`.

**Tres reglas que valen para lo que venga:**

1. **Las keys de los slots no se renombran aunque cambie la sección.** Se reusan
   con otra etiqueta (`nosotros.proposito.image`, `home.frase.*`,
   `home.promesas.image`…), o lo que la clienta ya subió queda huérfano y la
   página vuelve a los assets del repo.
2. **`createClient` de `supabase/server.ts` lee `cookies()` y vuelve dinámica la
   página.** Los viajes volvieron a la home y **la home sigue siendo estática**
   porque se leen con `src/lib/supabase/public.ts` (sin cookies) + `revalidate =
   3600`. Corolario: los server actions del panel tienen que `revalidatePath()`
   las rutas públicas, o con el ISR de una hora lo editado tarda en verse.
3. **Todo lo que anima respeta `prefers-reduced-motion`**, que Julia no
   contempló: los bloques de scroll largo se aplanan a texto normal.

**Testimonios: tres juegos distintos** (confirmado por Julia). Salieron del
código a la tabla `testimonials` (migración `20260827200000_testimonials.sql`) con
panel en `/admin/testimonios`. `placement` = `home` / `sesiones` / `viajes`; lo
despublicado no sale de la base; **si una sección no tiene ninguno, su bloque no
se dibuja**. Los tres reales quedaron sembrados en `home`; los otros dos juegos
los carga la clienta.

**El panel de multimedia acepta videos** (`docs/MULTIMEDIA.md`). Un slot sigue
guardando **una sola URL** y `BackgroundMedia` decide imagen o video por la
extensión. Se comprimen en el browser con canvas + `MediaRecorder` (WebM 720p,
sin audio) — **no** con `ffmpeg.wasm`, que son 25 MB de descarga. **Corre en
tiempo real**: 8 segundos de clip tardan 8 segundos, de ahí el tope de 40s.
**Ojo con el free tier**: no aprieta el 1 GB de storage sino los **5 GB de egress
mensuales**, porque el video se descarga en cada visita (~3.300 visitas con un
clip de 1,5 MB).

**Lo que falta:**

- Los **videos y el patrón de símbolos** los tiene que mandar Julia.
- **`/contenidos`, `/cuenta` y el detalle de viaje no fueron rediseñados** y
  siguen con el sistema visual anterior. Conviven, pero el corte se nota.
- **6 preguntas sin responder** en `~/Escritorio/consultas-julia-rediseno.html`:
  tipografía (cargó Domine+Montserrat pero el mockup renderiza Georgia), navbar
  que volvió a ser translúcido, copy huérfano, nomenclatura Sesiones/Viajes en
  todo el sitio, y el botón de la cuenta.
- **Copy de la clienta sin lugar** en `docs/COPY_HUERFANO.md`: metodología (los
  hongos y la psilocibina), "Nuestra Visión" y "La humanidad". No se borró.
- **Sin verificación visual**: la extensión de Chrome no está conectada. Se
  verificó con `tsc`, lint y build de producción.
- Quedaron **sin uso** `QuoteBand`, `ImageStatements`, `HumanitySection`,
  `GoldDivider`, `FeatureBlock`, `DocumentCard`, `CallBand`, `ClosingSection` y
  `ClosingBanner`, más los cuatro de agosto. No se borraron: varios cargan el
  copy huérfano.

### Sesión del 2026-08-27 (bis) — la pantalla de acceso de Julia

Julia mandó `login.html` y `register.html` (en `~/Descargas`, **fuera del repo**).
**Son el mismo archivo con el prefijo de las clases renombrado** (`login-` /
`reg-`): un solo componente, `src/components/ui/AuthScreen.tsx`, con el copy y el
formulario como props.

- **Imagen a la izquierda, formulario a la derecha.** La imagen es una *tarjeta
  flotante* (margen, esquinas, sombra) que se mete bajo el panel del formulario
  con un margen derecho negativo. **En mobile no se muestra** (`hidden md:block`,
  el breakpoint único de 768px de todo su diseño).
- **La foto venía embebida en base64** dentro de los dos HTML (una costa
  bioluminiscente, 816×1456). Extraída a `public/img/cuenta-acceso.webp`
  (113 KB → 54 KB) y editable desde el panel: grupo **"Acceso"** nuevo en
  `/admin/multimedia`, slot `cuenta.acceso.image`, recorte 9/16.
- **El Ken Burns son DOS copias de la misma imagen**, no una: la segunda lleva
  `animation-delay:-1s` y la que termina su acercamiento se funde con la que
  recién arranca. Con una sola copia el ciclo de 6s saltaría a la vista.
  `@keyframes kb-zoom` en globals.css. **Ojo con `prefers-reduced-motion`**: no
  alcanza `animation:none`, porque la segunda copia se quedaría con la opacidad 0
  del estado inicial tapando a la primera — hay que esconderla explícitamente.
- **Todo lo que anima va en CSS** (`animate-kb-zoom`, `animate-auth-card`), así la
  pantalla sigue siendo Server Component y el `"use client"` queda acotado al
  formulario, que ya lo necesitaba por `useActionState`.
- Los estilos de campo salieron a `src/app/cuenta/fields.ts` y los comparten los
  **cuatro** formularios: ingreso, registro, recuperar y clave nueva. Las dos
  últimas pantallas también pasaron al `AuthScreen`, porque quedaban descolgadas
  a un click del login nuevo.
- **La vista con sesión NO se rediseñó**: Julia solo mandó el estado deslogueado.

Verificado: `tsc`, lint, build de producción y capturas reales de `/cuenta`,
`/cuenta?modo=registro` y `/cuenta/recuperar` en 1440×900 y 390×844.

**Sin verificar end-to-end** (requiere sesión de admin): subir una foto nueva al
slot `cuenta.acceso.image` desde Multimedia y verla en la pantalla de acceso.

### Sesión del 2026-08-27 (ter) — el motor de reveal, con la spec de Julia

Julia dejó `spec_verificacion_sitio.html` (en `~/Descargas`, **fuera del repo**):
el inventario exacto de selectores, umbrales, duraciones y delays sacado de los
tres HTML aprobados. La auditoría cruzada quedó en
`~/Escritorio/auditoria-animaciones-julia.html`. **Los tres HTML originales
desaparecieron de Descargas** al llegar estos archivos — hay que pedírselos.

`src/components/ui/Reveal.tsx` pasó de un fade fijo a los tres componentes del
sistema: `Reveal` (contenedor observado), `RevealItem` (hijo de una cascada) y
`RevealLine` (la línea dorada que crece). Antes **todo el sitio** revelaba con
`once + margin:"-100px" + y:40 + 0.8s`, sin cascada. Ahora:

| | Julia | Antes |
|---|---|---|
| disparo | umbral 0,22–0,40 del elemento | `margin:"-100px"`, apenas asoma |
| cascada | 150ms entre título, línea, cuerpo, CTA | ninguna |
| distancia | 24px (30 en frases, 40 en el manifiesto) | 40px siempre |
| duración | 0,9s / 1,2s / 1,6s según bloque | 0,8s siempre |

**Tres cosas que no son obvias y no hay que "simplificar":**

1. **El observador se arma después de `load` + doble `rAF`.** Es el bug que ella
   documentó en los tres archivos: el `IntersectionObserver` evalúa la
   intersección **en el instante del `observe()`**, y si las fuentes o las
   imágenes todavía no asentaron el layout puede creer que la sección ya está en
   pantalla y disparar todo al cargar. Con `once` eso es **irreversible**.
   Y la espera tiene que gatear el **observador**, no la salida: por eso a
   `useInView` se le pasa una ref vacía hasta que está armado. Gatear solo la
   salida no serviría — `useInView` ya habría quedado en `true` desde el montaje.
2. **Se observa la SECCIÓN, no la columna de texto de adentro.** El umbral se
   mide sobre lo observado: con el contenido centrado en una sección de pantalla
   completa, un 0,3 sobre el bloque interno dispara muchísimo más tarde que el
   mismo 0,3 sobre la sección (verificado: al 38% de la sección visible, con el
   bloque interno observado seguía en 0). Además, observando la columna el
   bloque **se apaga cuando todavía se lo ve**, porque la columna baja del
   umbral antes que su último hijo salga de pantalla. De ahí `Reveal as="section"`
   y la prop `reveal` de `CreamSection`.
3. **`RevealLine` anima `scaleX` con `origin-left`, no `width`.** Se ve igual y
   lo resuelve el compositor. **Ojo**: la línea crece en la home (70px) y en
   `/nosotros` (64px), pero en `/viajes` y en "Salud y Seguridad" es **estática**
   — así está en el código aprobado, la spec lo marca como intencional.

**Reversibilidad: hay dos criterios y conviven a propósito.** La home es
one-shot (`once` por defecto); `/nosotros` y `/viajes` son reversibles
(`once={false}`), que es lo que hace `nosObserveToggle`/`expObserveToggle`. Está
preguntado cuál gana.

Otros arreglos que salen de la spec: **"Voces de Luz" perdió su animación de
entrada** (en el código aprobado es el único bloque sin observer, el carrusel
está siempre visible), `WordSequence` se rehízo con los siete elementos como
hijos **directos** del contenedor —el escalón de Framer se reparte entre hijos
directos, anidarlos daba dos tiempos en vez de siete— y sus retardos van de 0,1s
a 1,2s.

**Lo que sigue de la auditoría, sin hacer**: las fases 2 y 3 del scroll-story de
la home (falta el "destilado" entero y el viaje de las keywords, y el tramo mide
360vh contra 400vh), las alturas fijas en px (atmos 900, tecnología 900, cierre
600 — hoy son `100svh`), "Nuestro propósito" palabra por palabra con
`translateY(110%)`, los símbolos girando de `/nosotros` (los PNG ya están en
`~/Descargas`), la flecha discover y la cartelera cerrada por defecto.

Verificado con Chrome headless sobre el sitio corriendo, no a ojo: que al cargar
el contenido está en 0 y aparece al llegar; que al 10% de sección visible **no**
dispara y al 38% sí; que `/nosotros` revierte al subir y la home no; el orden de
la cascada; que con `reduce motion` el contenido queda visible y sin observador;
y un barrido de las tres páginas completas que confirma **cero elementos que
queden invisibles**. Más `tsc`, lint (los 2 errores de `multimedia/SlotEditor.tsx`
son previos) y build de producción.

### Sesión del 2026-08-28 — auditoría del frontend: el botón invisible y el bug de `useScroll`

Reporte de Ignacio: animaciones incompletas, cosas que no andan en iPhone y
botones ilegibles ("«Ver próximas fechas» es azul como el fondo"). Auditado en
Chrome real (CDP, 390x844 y 1440x900), no a ojo.

**1. El botón «Ver próximas fechas» era azul sobre azul.** `Collapsible` nació en
`/viajes`, dentro de una `CreamSection`, y por eso su texto es `#05125a`. En la
home el mismo botón cae sobre el `#020c41` de la sección del calendario. Ahora
tiene prop **`tone`**: `light` (crema, el default de /viajes) y `dark` (borde y
texto `primary-container`, que es lo que usa la home). **Cualquier uso nuevo del
Collapsible sobre fondo oscuro tiene que pasar `tone="dark"`.**

**2. `useScroll` estaba roto en los dos bloques de scroll largo** — este es el
hallazgo importante y explica lo de "la animación de conciencia / potencial /
dimensión / evolución se rompe". Afectaba a `ScrollStory` (home) y a
`StickyStory` (/nosotros, "Somos investigadores…").

Framer Motion 12 **delega las animaciones ligadas al scroll al motor nativo del
browser** (`ViewTimeline` + WAAPI) cuando el valor viene de `useScroll` y la
propiedad es acelerable, como `opacity`. Para traducir
`offset: ["start start", "end end"]` usa el rango **`contain`**, que es el tramo
en que el elemento entra ENTERO en la pantalla. Estos bloques miden 360vh y
260vh: **nunca entran enteros**, así que ese rango es degenerado y lo que pinta
el compositor no tiene nada que ver con el progreso real.

Medido: `scrollYProgress` daba 0 → 1 perfecto y el `progress` del efecto WAAPI
también, pero la opacidad que terminaba en el DOM subía hasta ~0.75 del recorrido
y después **volvía sola a su valor inicial**. O sea que las palabras clave se
desvanecían justo cuando tenían que quedar solas en pantalla, y los párrafos de
/nosotros se apagaban en orden. Pasaba **igual en escritorio**: no era un bug de
mobile, se notaba más ahí.

Arreglado con **`src/lib/use-section-progress.ts`**: un `MotionValue` propio
actualizado desde un listener de scroll (coalescido a un `rAF`). Al no tener
timeline asociada, Framer no puede delegarlo y escribe los estilos desde JS. Se
siguen animando sólo `opacity` y `transform`. **Si algún día se vuelve a
`useScroll` en un bloque más alto que la pantalla, hay que volver a verificarlo
en el browser** — compila igual y se ve mal.

**Ojo con el umbral de `Reveal` en secciones altas**: el ratio de intersección
máximo alcanzable es `alto de pantalla / alto de la sección`. Una sección de 4
pantallas nunca pasa de 0.25, así que un `amount` mayor **no dispara nunca**. Se
revisaron las tres páginas a 390x844 y ninguna está en ese caso (el más ajustado
es `#somos`, con 0.38), pero es la trampa a chequear al agregar una sección alta.

Verificado en el browser, punto por punto: los 11 puntos del recorrido de
`ScrollStory` y los 9 de `StickyStory` ahora coinciden **exactos** con el valor
esperado de cada transform; cero animaciones WAAPI colgadas; barrido de las tres
páginas sin elementos que queden invisibles; `prefers-reduced-motion` sigue
aplanando los dos bloques a texto normal. Más `tsc`, lint y build de producción.

**3. Dos contrastes abajo del mínimo, corregidos con tokens que ya existían** —
no se inventó ningún hex nuevo, para no salirse de la paleta de Julia:

- El oro de acento `#b3964b` en las etiquetas chicas sobre fondo claro
  ("Portales de transformación" de `/viajes`, el "FECHA" de `TripCard`, las
  flechas de `WordSequence`) daba **2,66:1** sobre la crema. Pasaron a
  **`text-on-primary-container`** (`#755c21`), que es justamente el rol del
  sistema para texto oscuro sobre superficie dorada: **5,93:1** medido sobre la
  crema y 6,35:1 sobre blanco.
- El `CtaLink variant="ghost"` usaba `primary-fixed-dim` (`#e3c37d`), que sobre
  el azul del panel Sesiones de la home daba ~4:1. Pasó a **`primary-container`**
  (`#f9d78f`): 4,9:1. El borde subió de `/45` a `/55` para acompañar.

**La regla que sale de esto**: `primary-fixed-dim` es el oro de *acento* (bordes,
íconos, headings sobre fondo oscuro). Para **texto chico sobre fondo claro** va
`on-primary-container`, y para **texto sobre azul** va `primary-container`. El
`#b3964b` sirve como relleno y borde, no como color de texto.

### Sesión del 2026-09-01 — el pago sube a la plataforma (rama `cobros`)

Charla de Ignacio con Sofía. Tres definiciones, y una de ellas **corrige algo que
le habíamos dicho mal**:

1. **Encuadrado acepta tarjeta de crédito y pagos desde el exterior**, aunque
   cobren comisión. Nosotros le habíamos dicho que era sólo para Chile: era
   falso, y estaba escrito así en `docs/ENCUADRADO.md` §6. Corregido en §7 de ese
   doc. Consecuencia: el `payment_url` de Encuadrado pasa de "sirve a medias
   para los chilenos" a **el único checkout real disponible**.
2. **Para euros, la cuenta de Santander.**
3. **Estela confirma el pago desde el panel mirando el comprobante**, como en la
   tiquetera de Manso Club. Eso desactiva la objeción principal contra Encuadrado
   (no tiene webhooks): la confirmación manual no es un provisorio, es el
   mecanismo.

Implementado, ver **`docs/PAGOS.md` §6**. Migraciones
`20260901220000_notification_kind_payment_proof.sql` y
`20260901220100_payment_rails_and_proofs.sql`.

- **`/admin/pagos`** (sección nueva del panel): Estela carga los medios de cobro
  — nombre, a quién le corresponde, instrucciones multilínea, moneda, link
  opcional, visible sí/no. **Los datos bancarios no van en el repo**: la
  migración siembra los dos rieles vacíos e inactivos.
- **`payment_methods` es tabla propia y NO slots de `site_content`**: ahí el
  registro de slots ya existía y tenía panel, pero `site_content` se lee con el
  cliente público, o sea que `anon` la puede listar. Un IBAN, un titular y un RUT
  son datos de personas — el SELECT arranca en `authenticated`.
- **`payment_proofs` es tabla hija y no columnas en `applications`**, por lo
  mismo de la migración de dos etapas (cada aporte del postulante es un INSERT,
  nunca un UPDATE sobre la fila con sus respuestas) **y porque son varios**: el
  flyer promete seña del 50% y saldo.
- **Bucket `comprobantes` PRIVADO**, el único del proyecto. Un comprobante lleva
  nombre, cuenta y a veces el saldo de quien transfiere; público significa
  "cualquiera con la URL lo abre". El panel lo abre con `createSignedUrl` a 10
  minutos. **Acepta PDF** — en un bucket privado no aplica el riesgo que dejó
  afuera al SVG en los públicos.
- **Ojo con el enum**: `alter type ... add value` no se puede USAR en la misma
  transacción en la que se agrega, y cada migración corre en una. Por eso el
  `payment_proof` de `admin_notification_kind` va en su propia migración, aparte
  del trigger que lo escribe.
- **El postulante no tiene DELETE sobre el bucket** a propósito, así que el
  action **no borra** el archivo si el insert de la fila falla: dárselo le
  permitiría hacer desaparecer un comprobante ya revisado. Un archivo sin fila
  queda huérfano y no lo ve nadie.
- La pantalla de estado (`/viajes/[id]/solicitar`) muestra los rieles y el
  formulario de subida; el mail `SolicitudAprobada` lleva los datos de pago y su
  CTA pasó a apuntar ahí, no a la página del viaje.
- **Subir un comprobante NO marca el pago.** `payment_status` lo sigue moviendo
  Estela.

Verificado: `tsc`, lint (los 2 errores de `multimedia/SlotEditor.tsx` son
previos), build de producción, y la RLS probada con `set role` sobre la base real
— el dueño de una solicitud aprobada inserta y no relee, otro usuario rechazado,
la misma solicitud sin aprobar rechazada, UPDATE revocado para todos, `anon` sin
grant sobre `payment_methods`, un no-admin ve sólo los activos y no los escribe,
y el trigger escribe el aviso. Filas de prueba borradas. Advisors sin novedades.

**Sin verificar end-to-end** (requiere sesión, la hace Ignacio): cargar un riel
desde `/admin/pagos`, verlo en la pantalla de un aprobado, subir un comprobante y
abrirlo desde el panel.

**Lo que sigue**: la moneda (`trips.price` es un número sin moneda) y la
integración con Encuadrado. El plan de las dos y las 8 preguntas para Sofía están
en `~/Escritorio/cosmic-eagle-cobros-requerimientos.txt`. **Lo bloqueante es una
sola**: si los servicios de Encuadrado emiten boleta electrónica, el
`POST /bookings` exige RUT y comuna chilena, y ahí se cae justo el caso
internacional que motivó todo esto.

### Sesión del 2026-09-02 — el precio en dólares y las FAQs editables

Dos cosas, las dos en la rama `cobros` (que sigue **sin pushear**: `main` está en
`066bfdd`, igual que producción).

#### 1. El precio de cada viaje está fijado en USD

Punto 6 de las ocho preguntas de cobros, respondido por Ignacio: es una decisión
de producto, no un dato de Sofía. Detalle en `docs/PAGOS.md` §7.

- **Sin migración.** La moneda que varía es la del **riel**, y esa ya vive en
  `payment_methods.currency`. Una columna `currency` en `trips` sería una
  constante guardada siete veces.
- `formatAmount` se mudó de `payments.ts` a **`src/lib/format.ts`** y ahora
  imprime `USD 900`. Es la **única** función que escribe un precio: antes el
  `USD` estaba a mano en `TripsList` y en las dos vistas del detalle, y la
  pantalla del postulante lo omitía a propósito (hedge de la indefinición).
- Un riel con moneda distinta de USD aclara **"· el equivalente del día"**.
- El documento para Sofía pasó de 8 preguntas a **4** (`~/Escritorio/cosmic-eagle-cobros-requerimientos.txt`).
  De las que salieron, la de la seña la decidí sola y está marcada como
  reversible: **por Encuadrado se cobra el total**, la seña sigue siendo
  transferencia con comprobante.

#### 2. `/faqs`, editable desde el panel — ver `docs/FAQS.md`

Migración `20260902140000_faqs.sql`: tabla `faqs` + enum `faq_placement`
(general / sesiones / viajes), panel en `/admin/faqs`, página pública `/faqs`
con acordeón `<details>` nativo, y hero editable desde Multimedia (grupo nuevo
"Preguntas frecuentes"). Mismo patrón que `articles` y `testimonials`.

**Ojo, dos cosas que no hay que "arreglar":**

- **La tabla sale VACÍA a propósito.** El texto es de la clienta: Sofía escribió
  los dos juegos en los anexos de `web-cosmic-journey-ES.md`, pero **ese archivo
  se perdió** — vivía en `~/Descargas` (hoy vacía) y nunca se copió al repo. Con
  él se fue también el anexo de **Privacidad**, que era lo que iba a llenar
  `/privacidad`. Es la segunda vez que pasa: los tres HTML de Julia
  desaparecieron igual. **Lo que mandan las clientas se copia al repo.**
- **El `Reveal` de esta página NO observa la sección**, a diferencia del resto
  del sitio. El ratio de intersección máximo alcanzable es *alto de pantalla /
  alto del observado*, y acá **el alto lo decide la clienta**: con suficientes
  preguntas la sección nunca llega al umbral y, con `once`, no aparece nunca. Se
  observa sólo el encabezado (alto fijo) y la lista queda visible desde el
  arranque. Medido: encabezado 18,35 de ratio máximo contra 1,03 de la sección.

**De paso, un bug de todo el sitio**: desde que el navbar es opaco (20/08),
cualquier anclaje dejaba la sección 84px debajo de él — incluidos `#sesiones` y
`#viajes` del desplegable, que son la navegación principal a Experiencias.
Arreglado con `scroll-padding-top` en `html`. Verificado en el browser: el top de
`#sesiones` pasó de 0 a 84.

Verificado: `tsc`, lint (los 2 errores de `multimedia/SlotEditor.tsx` son
previos), build de producción (`/faqs` queda `○` con ISR de 1h), la RLS probada
con `set role` sobre la base real —`anon` y un no admin ven sólo lo publicado y
no escriben; el admin ve lo oculto, escribe, y el trigger sella el autor; el
grant por columna bloquea tocar `updated_by`—, advisors sin novedades, y la
página medida en Chrome real a 1440×900 y 390×844: los encabezados van de
opacidad 0 a 1 al llegar, el acordeón abre (64 → 260px) con los dos párrafos, la
pregunta despublicada no está en el DOM, y el estado vacío rinde el aviso.
Filas de prueba borradas, la tabla volvió a cero.

**Sin verificar end-to-end** (requiere sesión de admin, la hace Ignacio): cargar
una pregunta desde `/admin/faqs` y verla en `/faqs`, y el grupo nuevo de
Multimedia.

### Sesión del 2026-09-02 (bis) — el documento de comunicaciones y el estado "conversemos"

Sofía mandó `Comunicaciones-Orden-Cronologico_1.pdf` (26/08): las **14
comunicaciones automáticas** al viajero, ordenadas por momento del flujo, con
asunto y copy completo. **El PDF no está en el repo** — el copy está transcripto
entero en **`docs/COMUNICACIONES.md`**, que además trae el cruce contra lo
implementado y los 6 pendientes de definir de ella. Es la aplicación de la regla
que ya nos costó tres documentos: lo que mandan las clientas se transcribe el
mismo día.

Ojo con el nombre: dice "orden cronológico de la página" pero **no es la
estructura del sitio**, es el árbol de los mails.

Tenemos **5 de 14**. Lo que falta no son diez templates: son cinco piezas de
sistema (seña y saldo, consentimiento + aprobación del formulario de salud,
envíos programados por fecha del viaje, formulario de contacto, formulario de
feedback). **"Tu espacio personal" aparece en seis de los catorce correos**, así
que `/cuenta` es la ruta con más deuda de este documento — y es la que Julia no
rediseñó.

**Dos correcciones al documento**, anotadas en `docs/COMUNICACIONES.md` §5: su
pendiente 6 dice "la web está en inglés" y es falso (está toda en español, el
i18n no existe), y su modelo de pago con seña + saldo en cuotas **contradice lo
que decidimos el 01/09**. Las siete preguntas de eso están en
`docs/consulta-sofia-pagos.txt` y hay una nota cruzada en `docs/PAGOS.md` §8.
**No se implementa nada de pagos hasta que responda**: es lo único del documento
que cambia el schema.

#### Implementado: [2A] "Conversemos" — ver `docs/COMUNICACIONES.md` §6

Tercer resultado de revisión, entre aprobar y rechazar. Migraciones
`20260902160000` (el valor del enum) y `20260902160100` (el índice), aplicadas y
verificadas contra producción.

Se eligió por barato: **no inventa flujo, le pone nombre a algo que el sistema ya
sabía**. El trigger `notify_new_application` ya levantaba un aviso interno cuando
el filtro traía banderas de salud, pero ese aviso moría en el panel y la persona
quedaba en "en revisión" sin enterarse.

Tres cosas que no hay que "limpiar":

- **Dos migraciones y no una**: `alter type ... add value` no se puede *usar* en
  la misma transacción en la que se agrega. Mismo caso que `payment_proof`.
- **El índice `applications_one_active_per_trip_idx` tuvo que ampliarse** para
  incluir el estado nuevo. Sin eso, una conversación abierta dejaba a la persona
  mandar una segunda solicitud al mismo viaje — se duplicaría justo el caso
  delicado. Rechazo y vencimiento siguen fuera a propósito.
- **El correo no lleva botón y no dice qué hay que conversar.** El paso siguiente
  es humano, y el motivo suele ser un dato de salud: mismo criterio que
  `SolicitudRechazada`.

**Sin verificar end-to-end** (requiere sesión de admin): apretar «Conversemos» y
ver la pantalla del postulante. **El correo sigue sin salir** hasta verificar el
dominio en Resend.

### Sesión del 2026-09-02 (ter) — la seña, con las dos opciones

Sofía respondió las preguntas 1 y 2 de `docs/consulta-sofia-pagos.txt`: **hay que
ofrecer las dos opciones —seña o total— y el monto de la seña tiene que ser
editable.** Implementado el mismo día; detalle en `docs/COMUNICACIONES.md` §7 y
nota cruzada en `docs/PAGOS.md` §9.

Migraciones `20260902180000` (enum), `20260902180100` (columnas) y
`20260902180200` (la vista). Aplicadas y verificadas contra producción.

- **`payment_status` sumó `deposit_paid`**, entre `pending` y `paid`. Otra vez el
  enum en su propia migración: `alter type ... add value` no se puede usar en la
  transacción que lo agrega. Van tres veces que aparece esta trampa.
- **Dos columnas, no una**: `trips.deposit_amount` es *cuánto se pide* (lo
  publica ella, nulo = ese viaje se paga completo) y `applications.amount_paid`
  es *cuánto llegó* (lo registra Estela, **acumulado**). La segunda no se deriva
  de la primera y por eso existe: los correos [3A] y [3B] prometen decir el monto
  real. **El saldo es una resta, no una columna.**
- **`amount_paid` necesitó su propio `grant update`**: `authenticated` no tiene
  UPDATE a nivel tabla sobre `applications` desde la migración de dos etapas.
  Verificado que el grant no alcanza para que el postulante se marque pagado —
  lo frena la RLS.
- **La vista `my_applications` expone `amount_paid` al final.** `create or
  replace view` sólo acepta agregar columnas al final; reordenar obliga a
  dropearla con sus grants.
- **Se cerró un agujero que ya existía**: `markPayment` sólo avisaba en la
  transición desde `pending`, así que completar el saldo no mandaba nada. Ahora
  avisa en cualquier cambio real, que es el correo [3C].
- **Ninguna pantalla ni correo nombra el plazo de 15 días**: la pregunta 4 sigue
  abierta y prometer una fecha que después cambia es peor que no darla.

Quedan abiertas las preguntas 3 a 7 (cuotas, plazo, qué pasa si no paga, la
tarjeta, el riel del saldo). Ninguna bloquea lo construido; la 4 y la 5 bloquean
el recordatorio [3B], que además necesita el envío programado que no existe.

**Sin verificar end-to-end** (requiere sesión de admin): cargar una seña en un
viaje, aprobar a alguien, registrar la seña y ver el saldo en su pantalla.

### Sesión del 2026-09-02 (quater) — la entrega de Julia y las tres alineaciones

Julia mandó el **primer paquete formal de entrega** para la home, más el modal de
gate y un video. Todo copiado a **`docs/entregas/2026-09-02-julia/`** el mismo
día — es la regla que ya nos costó tres documentos (`~/Descargas` se vacía sola).

- **`HOMEPAGE/`**: `homepage_correccion.html` (mockup aprobado, con las tres
  rondas de corrección del 1/9), `design-system-homepage.md` (tokens, tamaños por
  sección, breakpoint único de 768px y **la tabla completa de animaciones** con
  trigger/duración/delay/reversibilidad), notas de proceso y el logo en PNG.
- **`tarjetas/`**: el modal **"¿Quieres seguir explorando?"** — gate de sesión
  sobre el detalle de una experiencia. Componente aislado, CSS puro, aprobado.
- **Un video**, cuyo nombre engaña: **no es la home**. Es un recorrido en mobile
  de **`/contenidos`** rediseñada, y trae la novedad más pesada del paquete (ver
  abajo). Es lo único de la entrega que **no** está en el repo — son 3 MB y la
  regla de binarios es "solo assets fijos de layout". Vive en
  `~/Escritorio/things/cosmic-eagle-material/entregas-julia/2026-09-02-contenidos-mobile.mp4`, fuera de
  `~/Descargas` para que no se lo lleve la limpieza.

**El código de acceso volvió, y con diseño.** El video muestra `/contenidos`
como hero → "Tecnología Humana y Ciencia del Alma" (el mismo componente de la
home) → **"APRENDIZAJE"**, acordeón de tres niveles (Fundamentos / Evolución /
Avanzados, 3 módulos cada uno) → **"VER MÁS"** (Testimonios Extendidos /
Artículos & Vlog / Ebook). Todo con candado, y un modal dorado **"SOLO PARA
MIEMBROS — Introduce tu código de acceso"**. Confirma la lectura del anexo de
Privacidad (gate de contenido por nivel, no un login alternativo) y
**contradice el `/contenidos` que está en producción**, que es un hub público de
artículos por categoría. No implementar hasta definir quién emite los códigos,
cómo se asigna el nivel y qué pasa con los artículos ya cargados.

**Hecho en esta sesión — las tres alineaciones baratas:**

1. **Montserrat reemplaza a Literata** como fuente de cuerpo (`layout.tsx`,
   `globals.css`). Julia lo cerró explícito: Literata nunca fue intencional y un
   render en Georgia es falla de carga. Cierra una de las 6 preguntas del 27/08.
   Verificado en el browser: `font-family` computado es Montserrat, self-hosteada
   por `next/font`.
2. **El celeste es `#0079b3`, y los degradés van rectos.** El navbar remataba en
   `#026fab` con meseta hasta el 31% y el footer tenía un `#062a72` al 55%: los
   dos salían de muestrear los PNG. El mockup aprobado dice
   `linear-gradient(90deg,#05125A,#0079B3)` en los dos, sin escalas. También se
   alineó `--color-secondary-container` (`#0079b2` → `#0079b3`).
3. **Nomenclatura Sesiones/Viajes en todo el sitio, panel incluido.** Cierra la
   pregunta 5 del 27/08. **El enum de la base NO cambió**: en `trips.type` siguen
   siendo `retiro` y `ceremonia`, y renombrarlos costaría una migración y tocar
   cada query — lo que cambia es la etiqueta, que vive en `src/lib/trip-type.ts`
   y en `TRIP_TYPES` de `constants.ts`. **Ojo con la palabra "ceremonia"**: en el
   formulario de salud, en `ScreeningForm` y en el CRM significa *el ritual*, no
   el tipo de viaje, y ahí no se toca.

**Las rutas del admin se movieron** (es lo único de esta sesión que rompe links):

| Antes | Ahora |
|---|---|
| `/admin/viajes` (redirect) + CRUD | `/admin/experiencias` — el CRUD (form, actions, nuevo, editar) |
| `/admin/retiros` | `/admin/viajes` — listado `type=retiro` |
| `/admin/ceremonias` | `/admin/sesiones` — listado `type=ceremonia` |

No quedaron stubs de redirección: son rutas detrás del login del panel, a las que
sólo se llega por el nav.

**Pendiente de Julia**: el video del hero (5s), y las imágenes de Atmosférica,
Tecnología del Alma y Cierre. El destino real del link "Contacta soporte" del
modal (hoy `#`).

**Requerimiento nuevo del panel**, de sus aclaraciones: cada banner de
imagen/video tiene que aceptar **cajas de texto opcionales encima, con elección
de tamaño de fuente**. Hoy un slot de `site_content` guarda una sola URL y nada
más — es un cambio de forma del registro de slots, no una entrada más.

**Lo que confirma y no hay que tocar**: el navbar opaco está bien; `.scroll-story`
(400vh sticky) es exactamente el caso del bug de Framer/`ViewTimeline` que
arreglamos el 28/08 con `use-section-progress.ts`; `.symbol-note` es código
muerto; y **la home es one-shot mientras Nosotros/Experiencias/Contenidos son
reversibles** — eso cierra la duda del 27/08: conviven a propósito, y ya está así.

**Hecho después, con el mockup ya en mano — el scroll-story de la home.** Las
fases 2 y 3 estaban pendientes desde el 27/08 y por eso el efecto no se leía: el
texto se apagaba entero de golpe y la lista de palabras aparecía centrada, en vez
de que las palabras se despeguen del párrafo y viajen al centro. Ahora
`ScrollStory.tsx` sigue las cuatro fases del motor del mockup, con sus umbrales
literales (0.28 / 0.55 / 0.78 / 0.80) y el tramo de 400vh (medía 360).

- **Fase 2 es la que faltaba entera**: los siete tramos de texto blanco se apagan
  en cascada, uno por uno, y las palabras clave quedan encendidas dentro del
  párrafo. No se apagan a cero: queda un 8%.
- **Fase 3 es el viaje**: cada palabra sale del offset en px donde estaba en el
  texto (`KEYWORD_START_OFFSETS`, valores de Julia) y llega al centro creciendo
  de `scale(0.6)` a 1, mientras el bloque de texto se apaga entero.
- **Sólo la primera aparición de cada palabra se marca.** "conciencia" vuelve a
  aparecer en el tercer párrafo: si se marcara también, habría cinco palabras
  encendidas y sólo cuatro viajando al centro. Por eso el split fusiona los
  tramos vecinos — sin eso salen ocho tramos y no los siete del mockup.
- **Ojo al verificar en Chrome headless**: viene con `prefers-reduced-motion:
  reduce` por defecto, así que sirve la versión aplanada y parece que nada anima.
  Hay que pedir `reducedMotion: "no-preference"` en el contexto de Playwright.

Verificado en el browser midiendo el DOM en ocho puntos del recorrido: el orden
de la cascada, las opacidades de los siete tramos, el `translate`+`scale` de cada
palabra en cada punto y el umbral del botón, todo contra el valor esperado del
mockup. Más capturas a 1440×900 y 390×844 a mitad del viaje.

**El CTA sigue siendo una divergencia**: en el mockup "Explorar experiencias"
abre la cartelera que está abajo (`toggleCartelera()`), acá linkea a `/viajes`.

**Lo que falta de la entrega**: auditar la home sección por sección contra
`homepage_correccion.html` (ahí aparecen, entre otras, la altura del navbar —
96/72px en el mockup contra 84/64px nuestros — y la del logo), portar el modal
como `GateModal` y engancharlo al carrusel de experiencias para el usuario sin
sesión.

### Sesión del 2026-09-02 (quinquies) — el recorrido en capturas y las 15 correcciones de Julia

Todo lo de abajo está **mergeado a `main` y deployado a producción** (verificado
contra el sitio en vivo con marcadores exclusivos del commit).

#### 1. El embudo de inscripción, en capturas, para mostrárselo a Sofía

`e2e/capturas.escritura.spec.ts` recorre el mismo embudo que ya verifica
`inscripcion.escritura.spec.ts` y **captura cada pantalla**, incluidas las
cuatro del panel donde interviene Estela. `e2e/armar-indice.mjs` arma un
`index.html` con las capturas y un epígrafe por paso. Las imágenes van a
`~/Escritorio/things/cosmic-eagle-material/capturas-flujo-inscripcion/`, **fuera del repo**.

Tres cosas que hay que dejar como están o las capturas salen mal:

- **`prefers-reduced-motion: reduce` en el contexto** (como `contextOptions`, el
  `reducedMotion` suelto de `test.use` no tipa). Sin eso, media página sale en
  opacidad 0: el observador sólo reveló lo que estaba en el viewport.
- **El navbar se desfija, con dos reglas distintas**: el público reserva su hueco
  arriba y va `absolute`; el del panel es pegajoso y no reserva nada, así que ahí
  `absolute` lo saca del flujo y tapa el título — va `static`.
- Se esconde `nextjs-portal`, el badge del overlay de `next dev`.

#### 2. Las 15 correcciones de Julia

Entrega en `docs/entregas/2026-09-02-julia-correcciones/`, checklist cruzado
contra el código en **`docs/CORRECCIONES_JULIA_0209.md`**. Lo que hay que
recordar:

- **La píldora dorada es UN solo botón** y ahora es variante del sistema
  (`CtaLink variant="pill"`): en el mockup `.navbar-cta`, `.about-btn-ghost`,
  `.proposito-btn` y `.tec-btn` son el mismo diseño y sólo cambia el padding.
- **Los links del navbar y los indicadores de scroll van en Domine.** Heredaban
  Montserrat del `body` porque no llevaban `font-display`.
- **La frase manifiesto tenía los colores invertidos**: primera línea crema,
  segunda dorada en itálica.
- **La cartelera de la home vuelve a arrancar cerrada**, y la despliega
  "Explorar experiencias" — revierte los tres commits del 02/09 que la habían
  dejado a la vista (confirmado por Ignacio: gana Julia). El disparador está
  400vh más arriba, dentro del sticky del relato, así que el panel **no lleva
  botón propio**: `label` pasó a ser opcional en `Collapsible` y se abre por hash.
- **El calendario se mueve solo en escritorio** y se frena al hover. **El
  separador va como `mr` de cada tarjeta y NO como `gap` de la pista**: con
  `gap`, el recorrido de `-50%` cae medio separador corrido del arranque del
  segundo juego y el loop pega un saltito por vuelta.
- **La tarjeta de la cartelera cambió** (`calendariodeviajes_design.png`):
  portada apaisada (variante `strip` de `TripCover`, que es la proporción en que
  se guarda), los dos tags **debajo** de la portada y no superpuestos, y el pie
  con FECHA en Domine. El label de fecha va en `on-primary-container` y no en el
  `#b3964b` del mockup, por lo del 28/08 (3,4:1 en un texto de 10px).
- **"Voces de Luz" era lo único que no se había respetado**: pasó a fondo degradé
  azul, carrusel arrastrable pensado para nueve tarjetas, y franja de imagen al
  pie editable desde Multimedia (slot nuevo `home.voces.image`).
- **El gate de sesión existe** (`GateModal` + `ExperienceGate`): tocar una
  experiencia sin sesión abre la tarjeta aprobada. **No toca `TripCard`** —
  escucha el click en el contenedor, así la tarjeta sigue siendo un `<a>` real
  que se indexa, se abre en pestaña nueva y funciona sin JS. La página del viaje
  es pública igual: el modal es una invitación, no un candado.

**Dos hallazgos que no estaban en su lista y valen para todo el sitio:**

1. **La cascada de `Reveal` nunca funcionó.** `RevealItem` emitía siempre un
   `delay` en su transición, y cuando el padre orquesta con `staggerChildren`
   Framer implementa el escalón **como** ese delay: un `delay: 0` escrito a mano
   lo pisa. Los bloques que se veían escalonados lo lograban con retardos
   escritos uno por uno, no por el stagger. Medido en Chrome: los siete
   elementos de `WordSequence` cruzaban a opacidad plena **en el mismo
   milisegundo** (777ms los siete); ahora escalonan de a 185ms en escritorio y
   330ms en mobile, y la segunda línea del manifiesto entra 168ms después de la
   primera, que es el `transition-delay: 0.15s` del mockup. Está en el skill
   `scroll-driven-animations-no-confiar` de brain-data, con cómo medirlo.
2. **Un gate no puede interceptar el click desde el burbujeo.** `next/link` lo
   maneja primero: el evento llega al contenedor con `defaultPrevented` en true
   —o sea que no se distingue de un click ya atendido— y la navegación del router
   ya arrancó, así que prevenir el default no la frena. Va en **fase de captura**
   con `stopPropagation`. Y la sesión se lee con **`getSession` y no `getUser`**:
   el segundo pega contra el Auth de Supabase y hasta que contesta el click se va
   de largo, que es justo la primera visita.

**Queda abierto** (anotado en `docs/CORRECCIONES_JULIA_0209.md`): el destino real
de "Contacta soporte" (hoy sin linkear, como los links apagados del footer), una
foto pensada para la franja de Voces de Luz —el asset viejo es oscuro y casi no
se lee— y el tag de tipo con texto blanco sobre dorado, que es lo que pide su
mockup pero queda en contraste bajo.

**Y algo para mirar en algún momento**: `Collapsible` dice en su comentario que
renderiza el contenido siempre, aunque el panel esté cerrado, justamente para que
las tarjetas estén en el HTML para Google y para un lector de pantalla — pero el
código las monta recién al abrir (`{open && ...}`). Es previo (viene de
`/viajes`) y ahora también aplica a la home.

### Sesión del 2026-09-03 — el motor de correos programados

Migración `20260903030000_scheduled_emails.sql`, aplicada y verificada contra
producción. Es la pieza 4 de `docs/COMUNICACIONES.md` §4 — la que sola destraba
seis de los correos que faltaban. Arquitectura y decisiones en el §8 nuevo de ese
documento, y la parte operativa en `docs/EMAIL.md`.

Vamos **9 de las 15 comunicaciones** del embudo de Sofía (eran 7).

- **Hasta hoy todos los mails salían de un server action**: siempre había alguien
  apretando un botón. Los correos que dispara el calendario no existían porque no
  existía el disparador, no porque faltaran templates.
- `vercel.json` suma un segundo cron (13:00 UTC) que pega a `/api/cron/emails`.
  Ese barrido manda hoy **[3B] recordatorio de saldo** y **[4A] formularios
  pendientes**, con sus dos templates nuevos.
- **`scheduled_email_log` es el "no remandar"**: una fila por (solicitud, tipo),
  índice único. Los mails con botón releen el estado anterior para no repetirse;
  acá el disparador es el paso del tiempo y no hay estado anterior que leer.
- **`not_configured` no escribe fila, a propósito.** Sin `RESEND_API_KEY` —el
  estado de hoy— el barrido cuenta el envío como salteado y no deja rastro. Si
  dejara la fila, el día que se verifique el dominio todos los correos pendientes
  ya estarían dados por enviados. Un fallo real de Resend sí deja fila
  (`ok = false`), no se reintenta, y se avisa en la casilla del panel.
- **Un correo programado por persona y por corrida**: dos reglas pueden caer el
  mismo día sobre la misma solicitud, y dos automáticos juntos se leen como un
  sistema descontrolado. El segundo sale al día siguiente.
- **Entra `SUPABASE_SERVICE_ROLE_KEY` al proyecto**, en `src/lib/supabase/admin.ts`
  y sólo ahí: un cron no tiene sesión y con `anon` la RLS de `applications` no le
  muestra una fila. Si aparece un segundo consumidor, hay que justificar por qué
  no puede usar `createClient` de server.ts.
- **La ruta exige `CRON_SECRET` sin excepción** (401 si falta), al revés del
  keep-alive, que sin el secreto queda abierto. Allá lo peor que consigue un
  desconocido es un `select`; acá mandaría correos y gastaría cuota.
- **Los plazos viven todos en `src/lib/email/schedule-config.ts`** y casi todos
  son provisorios: las seis sugerencias que Sofía dejó al pie de su documento más
  dos inventados. Mismo criterio que los umbrales del CRM.
- **La firma de la clienta ("Con cariño, Equipo Cosmic Eagle / Un viaje hacia el
  Humano Luminoso") faltaba en los siete templates.** Se agregó **dentro de
  `BaseLayout`**, no en cada uno: es una regla del documento y escribirla siete
  veces garantiza que el octavo se la olvide.
- **[4A] nombra sólo el formulario de salud**, no el consentimiento como pide el
  copy: esa pantalla no existe. Mandar a alguien a completar algo que no puede
  completar es peor que pedirle una cosa sola.

Los cuatro correos que faltan ([6] preparación, [7] datos finales, [8]
integración, [9] feedback) **ya tienen su valor de enum y su plazo**. Lo que les
falta es contenido —`/preparacion`, los campos de logística de `trips`, el
material de integración, el formulario de feedback—, no maquinaria: cada uno es
una regla más en `dueEmails()` y su template.

**Dos trampas que sólo se ven corriéndolo** (las dos costaron un 500 real):
`health_form_first_time` vuelve como **objeto o `null`** y no como arreglo (la FK
es one-to-one), y el `!inner` del embed de `trips` no es decorativo — sin él, un
filtro sobre una tabla embebida no descarta la fila padre.

Verificado: `tsc`, lint, build de producción, y **el barrido corrido de verdad
contra la base** con seis solicitudes de prueba que cubren los casos (viaje
pasado, borrador, pago demasiado reciente, fuera de ventana, y los dos que sí
corresponden): selecciona exactamente las tres esperadas, el registro deja de
mandar lo ya mandado, la segunda regla toma el relevo cuando la primera ya salió,
y con Resend sin configurar la tabla de log queda en cero. Los dos templates
renderizados y leídos enteros. Filas de prueba borradas, advisors sin novedades.

**Lo que falta para que salga un solo correo sigue siendo el DNS**: verificar
`mail.cosmiceaglejourney.com` en Resend (Cloudflare del dominio). El barrido ya
dice cuántos correos están esperando ese momento — es el `skipped` de la
respuesta.

**Sin verificar end-to-end**: que Vercel dispare el cron nuevo en producción
(requiere el deploy y `SUPABASE_SERVICE_ROLE_KEY` cargada en las tres
environments), y el envío real, que depende del dominio.

### Sesión del 2026-09-03 (bis) — los campos de logística y el correo [7]

Migración `20260903060000_trip_logistics_fields.sql`, aplicada y verificada
contra producción. Pendiente desde el 15/08. Detalle en `docs/COMUNICACIONES.md`
§9 y la tabla completa en `docs/DATA_MODEL.md`.

Vamos **10 de las 15 comunicaciones** (eran 9): entró **[7] Datos finales**, que
no estaba bloqueado por el template sino porque tres de sus cuatro variables
—`{dirección}`, `{fecha y hora}`, `{lista}`— no existían como campo.

- `trips` sumó `city`, `country`, `area`, `venue_type`, `address`, `map_url`,
  `start_time`, `end_time`, `category` (enum nuevo `trip_category`), `includes`,
  `arrival_notes` y `packing_list`.
- **`location` pasó a ser columna generada** (`[area, ]city, country`). Se eligió
  eso y no partirla a mano porque la leen cuatro pantallas: con el mismo nombre y
  el mismo valor, ninguna se tocó. **Los ocho viajes cargados salieron byte a
  byte iguales**, y por eso hizo falta `area`: cuatro de ellos llevan barrio o
  paraje ("El Arrayán, Santiago, Chile") y con sólo ciudad y país lo perdían.
  **Escribirla ahora es un error de Postgres** — se escriben las tres de abajo.
- **La expresión usa `||` y `coalesce`, no `concat_ws`**: concat y concat_ws son
  STABLE y Postgres no las acepta en una columna generada, que exige IMMUTABLE.
- **`city` y `country` son NOT NULL** y el formulario los pide. Un viaje sin
  ciudad no se puede publicar ni comunicar.
- **La política de cancelación NO quedó en `trips`** (decisión de Ignacio): es la
  misma para todas, así que como columna había que reescribirla en cada carga y
  dos experiencias iban a decir cosas distintas por un descuido. Es un slot de
  `/admin/multimedia`, grupo nuevo **"Condiciones"**, y sale vacío a propósito
  porque el texto es de la clienta. `trips.terms` se quedó con lo que sí es por
  viaje.
- **La dirección exacta no es pública.** No sale en `/viajes/[id]` (verificado en
  el browser); aparece en el correo [7] y en el bloque "Para tu llegada" de la
  pantalla de estado, que sólo se dibuja con el cupo pagado.
- **El formulario del panel se partió en secciones** (Dónde, Cuándo, Quiénes y
  cuánto, Programa, Condiciones) y **"Antes de llegar" va plegado**, que son los
  campos que se completan cuando la fecha se acerca. Los demás bloques son
  `fieldset` y no `<details>`: **un control `required` dentro de un `details`
  cerrado bloquea el submit sin poder mostrar el aviso** ("An invalid form
  control is not focusable"). El plegable se puede plegar justamente porque
  adentro no hay nada obligatorio.
- **La única diferencia de campos entre los dos tipos es "Qué incluye"**, que es
  del Viaje (sale de ellas mismas, 06/08). Lo demás cambia de redacción.
  **Sigue sin confirmarse si una Sesión es siempre de un día**: mientras tanto el
  formulario pide las dos fechas para los dos tipos.
- **`/cuenta` ahora dice los montos**: "Reservá con USD 450 o pagá USD 900",
  "Falta el saldo de USD 450". Antes decía "Falta el pago" a secas porque esa
  tabla no leía el viaje. Es lo que prometen seis de los catorce correos cuando
  dicen "tu espacio personal".
- **[7] no sale si el viaje no tiene dirección ni lista cargada** (verificado con
  dos viajes gemelos, uno con datos y otro sin).

**Los tests del panel estaban rotos desde el 02/09 y nadie se había enterado**:
`panel.panel.spec.ts` seguía apuntando a `/admin/retiros`, `/admin/ceremonias` y
`/admin/viajes/nuevo`, las tres rutas que se renombraron ese día. Arreglados, más
assertions nuevas sobre el formulario (ciudad y país obligatorios, el plegable
que abre, y que "Qué incluye" no exista en una Sesión). **18 de 18 en verde.**

Verificado: `tsc`, lint, build, los 18 tests del panel y los 34 públicos, el
detalle público mirado en el browser (muestra horario, tipo de lugar, qué incluye
y la política; **no** muestra la dirección), la política de cancelación
renderizando desde el slot, y el cron corrido de verdad. Filas y viajes de prueba
borrados, los datos inventados que le puse a Los Vilos revertidos a null,
advisors sin novedades.

**Ojo al verificar a mano en `next dev`**: la primera respuesta de una ruta queda
cacheada y un cambio en `site_content` no se ve hasta agregarle una query string
distinta a la URL. Costó veinte minutos creer que el slot no funcionaba.

### Sesión del 2026-09-03 (ter) — de quién es cada cuenta, y el DNS mirado de verdad

Hasta hoy **todo el proyecto vivía en cuentas de Ignacio**, base de datos
incluida (Supabase con `ethoslogliberty+cosmiceagle@gmail.com`, Vercel en la org
`ethoslogs-projects`). Se repartió así (decisión de Ignacio):

| Servicio | Dueño |
|---|---|
| Dominio + Cloudflare | ellas — Sofía confirmó que tiene acceso |
| Google Workspace | ellas |
| Supabase | **pasa a Sofía** (pendiente) |
| Resend | **se crea con una casilla de ellas** (pendiente) |
| Vercel Pro | Ignacio, a propósito: es el vínculo del servicio técnico |

Detalle y las dos consecuencias prácticas en `docs/EMAIL.md` §"De quién es cada
cuenta". La que hay que no olvidarse: **al transferir el proyecto de Supabase,
quedar como miembro con permisos** o se pierden el SQL, las migraciones y el MCP.
El `project ref`, la URL y las llaves **no cambian** en una transferencia entre
organizaciones, así que las env vars de Vercel quedan como están. Crear un
proyecto nuevo y migrar a mano **no** es una opción: se pierden datos e historial.

**El DNS mirado de verdad, y dos cosas que el repo tenía mal:**

- **El subdominio de envío NO puede ser `mail.`**: `mail.cosmiceaglejourney.com`
  ya existe como **CNAME al sitio viejo** (el webmail del hosting anterior,
  probablemente) y un CNAME **no convive** con los TXT y MX que pide Resend en el
  mismo nombre. Va `envios.` o `notificaciones.`, que están libres. Corregido en
  `docs/EMAIL.md` y `docs/AUTH_EMAIL.md`, que decían `mail.` en varios lados.
- **El SPF no hay que fusionarlo.** El apex tiene
  `v=spf1 include:_spf.google.com ~all`, pero **los subdominios no heredan el SPF
  del apex**. La advertencia de fusionar aplicaba sólo a mandar desde la raíz.
- **No hay DMARC** (`_dmarc` no existe). Conviene, pero no se toca de apuro:
  afecta también al correo humano de ellas.
- Confirmado lo que ya estaba escrito: MX de Google, A al `5.181.161.73` del
  sitio viejo, NS de Cloudflare, DKIM de Google presente, y **sin comodín** en la
  zona (un subdominio inventado no resuelve).

**Pendiente de confirmarle a Sofía**: que exista
`contacto@cosmiceaglejourney.com`. Es el `reply_to` por defecto de todos los
correos y Resend no tiene bandeja de entrada — si no existe, cada respuesta a un
correo automático se pierde sin que nadie se entere.

### Sesión del 2026-09-03 (quater) — la biblioteca de contenidos

Sofía mandó `Biblioteca-Contenidos-Estructura.pdf` más los primeros contenidos
reales, como PDF de Canva. **Todo el análisis está en `docs/BIBLIOTECA.md`**:
transcripción de su especificación, cruce contra lo que existe, respuesta a sus
seis preguntas y el plan por fases. Los PDF originales viven en
`~/Escritorio/things/cosmic-eagle-material/entregas-sofia/2026-09-03-contenidos/`.

El documento **redefine `/contenidos`**: cinco categorías, navegación tipo
Netflix, plantilla única de lectura, tres niveles de acceso, Manual Evolutivo en
tres etapas, marca de agua y newsletter desde la biblioteca.

Hecho (mergeado a `main` y en producción, commit `b4db780`):

- **Las categorías pasaron de tres a cinco** (migración
  `20260903190000_article_categories_biblioteca.sql`): preparacion / salud /
  evolucion / tecnologia / testimonios. Se **reemplazó el enum entero** en vez de
  sumarle valores: la tabla estaba en cero filas, y `alter type ... add value`
  obliga a partir la migración en dos (van cuatro veces con esa trampa). La
  migración lleva un guard que la hace fallar si alguien la corre con artículos
  cargados.
- **El parser del cuerpo entiende cinco reglas**, no dos: `## `, `### `, listas
  con `- `, citas con `> ` y una entradilla en negrita al empezar un item
  (`**Título.** resto`). Esa última existe porque los textos de la clienta son
  listas de "concepto + explicación". **Sigue sin ser markdown y sin aceptar
  HTML**: cada regla elige una etiqueta, el texto sale como texto.
- **`src/components/ui/ArticleBody.tsx`** es la plantilla de lectura única que
  pide el documento. La gráfica definitiva la tiene que definir Julia.
- **`scripts/cargar-contenidos.mjs`** carga los `.md` de `docs/contenidos/` sin
  pasar por el panel. Idempotente (upsert por slug, y por autor + sección en
  testimonios). Es el **segundo consumidor de la service role key** después del
  cron de correos, y la justificación está escrita en el encabezado del script:
  corre fuera de Next, sin sesión, y las policies exigen `private.is_admin()`.
- Quedaron publicados **dos ensayos** (Preparación e Integración) y **ocho
  testimonios**, que llevan Voces de Luz de tres tarjetas a once.

**Ojo con el orden en que se hicieron las cosas**: el script escribe contra la
base de producción, así que los contenidos estuvieron vivos en el sitio **antes**
del deploy, renderizados por el código viejo (la etiqueta de categoría salía en
crudo, en minúscula). No rompió nada porque el filtro con un valor de enum
inexistente cae en el estado vacío, pero conviene deployar primero.

#### El bug que apareció de paso: el sitio era invisible con "reducir movimiento"

`Reveal`, `RevealItem` y `RevealLine` hacían `if (reduced) return <div>` y esa
rama dejaba el contenido en **opacidad 0 para siempre**. Afectaba al sitio
entero, no sólo a lo nuevo.

`useReducedMotion` no puede saber la preferencia en el servidor: ahí devuelve
`false` y el HTML sale con el `style="opacity:0"` de `initial="hidden"`. En el
cliente devuelve `true`, la rama corta renderiza un `<div>` sin estilo, y React
avisa *"some attributes of the server rendered HTML didn't match... **this won't
be patched up**"*: el atributo del servidor se queda pegado al nodo. Como esa
rama tampoco monta observador, nada vuelve a tocar la opacidad.

Ahora el árbol es el mismo en los dos casos y la preferencia sólo cambia la
**transición**, que va a duración cero. **El estado `hidden` no se toca**: es el
que pinta el servidor, y cambiarle el `y` reabre la misma grieta con el
`transform`. Guardado en el skill `scroll-driven-animations-no-confiar` de
brain-data.

**Al verificar animaciones en Chrome headless**: viene con `reduce` por defecto,
así que un test que quiere ver la animación necesita `reducedMotion:
"no-preference"` explícito, y uno que quiere probar esto necesita `"reduce"`.

#### Lo que queda abierto

1. **Niveles de acceso**, que es lo que destraba el Manual Evolutivo. Hay un
   **conflicto a resolver**: el video de Julia gatea con un *código de acceso*,
   este documento dice que el acceso se gestiona *desde la cuenta* y lo
   recomienda explícitamente. Coinciden en las tres etapas (Foundations /
   Evolution / Advanced). Recomendación en `docs/BIBLIOTECA.md` §3: por cuenta.
2. Navegación tipo Netflix, plantilla de lectura definitiva y marca de agua.
3. **Pedirle a Julia portadas propias**: las dos que hay salieron del PDF y son
   chicas (602×339 y 450×253), alcanzan para la tarjeta pero no para el banner.
4. **Avisarle a Sofía tres cosas** (detalle en `docs/BIBLIOTECA.md` §4): los tres
   testimonios de la página 12 de su deck están firmados los tres "Laura,
   Brasil"; aparece una casilla nueva, `estela@cosmiceaglejourney.com`; y el deck
   se pisa con el copy de `/nosotros`.

#### El material fuera del repo, ordenado

Todo lo que vivía suelto en el escritorio se juntó en
**`~/Escritorio/things/cosmic-eagle-material/`**: `entregas-sofia/`,
`entregas-julia/`, `capturas-flujo-inscripcion/` (las 19 del embudo) y
`reportes/`. Las capturas de verificación se borraron: las regenera el script.

### Sesión del 2026-09-03 (quinquies) — las correcciones de Julia y el desplegable

Todo lo de abajo está **mergeado a `main` y en producción**, verificado contra el
sitio en vivo. `main` volvió a ser la única rama (se borraron `cobros`, que ya
estaba contenida, y `desplegable-experiencias`, mergeada).

Julia mandó dos cosas, copiadas el mismo día a
`docs/entregas/2026-09-03-julia/`: un `.txt` con **12 correcciones** más las
capturas del estado actual y deseado de testimonios, y la **v3 del fix mobile**
de "Tecnología del Alma" (HTML autocontenido + design system + notas). Checklist
cruzado contra el código en **`docs/CORRECCIONES_JULIA_0309.md`**.

**Once de las doce entraron.** Lo que hay que recordar:

- **La línea negra del scroll era global, no de testimonios.** `globals.css`
  tenía `* { scrollbar-color: #e3c37d #0e0e0b }` — el riel en el negro de la
  paleta vieja, detrás del pulgar dorado. Ahora va **transparente** y toma el
  fondo de cada sección.
- **El botón de la cartelera alterna con un evento, no con el hash.** El
  disparador vive 400vh más arriba, dentro del sticky del relato, y el panel se
  abría por `hashchange`: al segundo click el hash ya apuntaba ahí y no pasaba
  nada. Ahora despacha un evento **cancelable** (`COLLAPSIBLE_TOGGLE`, en
  `Collapsible.tsx`) y el panel alterna; el salto lo hace el panel **sólo al
  abrir**, y si no hay ninguno escuchando el evento vuelve sin cancelar y el
  botón se comporta como el ancla que es.
- **El título de una experiencia es opcional pero nunca queda vacío**: la
  columna es `NOT NULL` y el nombre se usa en el asunto de cada correo, en el
  panel y en el `<title>`. Vacío se **deriva** del tipo y la ciudad ("Sesión
  Cósmica en Santiago"). **A confirmar con Julia**, cuyo pedido literal es no
  poner título.
- **La tarjeta de testimonio es de alto fijo (225px) y más ancha que los 300px
  del mockup**, que se dibujó con placeholders de una línea: con 250 caracteres
  reales, 300px no alcanzan para las seis líneas que entran en ese alto. El tope
  de 250 vive en el formulario y en el server action
  (`TESTIMONIAL_MAX_CHARS`), **no en la base**: un CHECK habría fallado con uno
  de los tres testimonios sembrados, que tiene 274 caracteres y hoy se recorta.
- **La sección de testimonios suma la altura del navbar a su padding de mobile**:
  mide una pantalla justa y la banda opaca le tapaba el título.
- El fix v3 de Tecnología es **sólo mobile**; el `<br>` del título de dos líneas
  es fijo y el cuerpo va **negro puro** en mobile, que es spec explícita.
- Los dos botones del cierre de `/nosotros` son la misma píldora con distinto
  relleno: entró la variante **`glass`** de `CtaLink` (degradé azul al 50% con
  blur). Ojo con pisar el fondo de una variante desde `className` — dos degradés
  arbitrarios sobre la misma propiedad los resuelve el orden de la hoja
  generada, no el orden en que se escriben.

**La que NO entró es la repetición de fechas de las sesiones**
(`docs/CORRECCIONES_JULIA_0309.md` §3): no es diseño, cambia el modelo de datos
y el embudo — pide tabla hija de fechas, que la solicitud registre a cuál se
postula, cupo por fecha y revisar el correo [7] y el programa por jornada.
Además es el mismo trabajo que la pregunta abierta desde el 06/08 sobre si una
Sesión es siempre de un día. **Espera a Estela y Sofía.**

#### El desplegable de «Experiencias» (§6 de ese documento)

Sofía lo vio "medio cuadrado". **Lo cuadrado venía del mockup aprobado de
Julia** —fondo plano, radio 12px y dos bloques de texto sin ningún indicio de
ser links, en un sitio donde todo lo demás es degradé—, no de una desviación
nuestra. Se le propusieron tres versiones (comparador con el navbar real en
`~/Escritorio/desplegable-experiencias.html`, fuera del repo) y eligió la 1
("filete y rombo") **con un 30% menos de opacidad**.

- Quedaron además **tres correcciones a su propia spec**: el panel va CENTRADO
  bajo el link (`left:50%`; teníamos `left-0`), entra con desplazamiento además
  del fundido, y toma el copy de su mockup — el nuestro decía "Encuentros
  ceremoniales de un dia", sin tilde.
- **Ojo con el vidrio bajo un navbar fijo**: el panel se abre sobre lo que haya
  debajo, y con la franja crema de "Tecnología del Alma" atrás el texto dorado
  se caía a ~2:1. Se arregla oscureciendo **el fondo**
  (`backdrop-brightness-[0.38]`), nunca subiendo la opacidad del panel — eso
  desharía lo que ella pidió. Medido sobre la crema: descripción 4,80:1 y título
  7,99:1.
- **Ojo con los reemplazos de clases por texto**: al agregarle el filtro al
  panel, el `backdrop-blur-2xl` que se buscaba estaba **dos veces** en
  `Header.tsx` y el filtro se coló también en el drawer mobile, que llegó así a
  producción. Corregido en el commit siguiente.

#### Verificado

`tsc`, lint (los 2 errores de `multimedia/SlotEditor.tsx` son previos), build de
producción, los **17 tests públicos** y los **18 del panel**, y medición en
Chrome real a 1440×900 y 390×844 sobre el build y después contra producción: la
frase manifiesto en 2 líneas exactas, "Voces de Luz" en exactamente una pantalla
(900/900 y 844/844) con la imagen del pie visible en los dos anchos, Tecnología
del Alma en una pantalla en mobile, la cartelera 0 → 876 → 0 px con dos clicks, y
el desplegable sobre los cuatro fondos que puede tocar.

**Ojo al verificar en local**: si el `next start` quedó levantado de un build
anterior, sirve el **HTML nuevo con el CSS viejo** y las mediciones dan cualquier
cosa (una sección de `100svh` midiendo 2415px, con `display:block` pese a la
clase `flex`). Hay que matarlo por puerto (`fuser -k 3000/tcp`): un
`pkill -f "next start"` se lleva puesto al propio shell, porque su línea de
comando también contiene el patrón, y el `pnpm start` que viene después nunca
corre.

**Sin verificar end-to-end** (requiere sesión de admin): cargar una experiencia
sin título y ver el nombre derivado, y cargar un testimonio de más de 250
caracteres para ver el aviso.

### Sesión del 2026-09-04 — el recorrido para mostrar, las páginas legales y las FAQs que volvieron

Sofía pidió ver el flujo de usuario completo en una videollamada y el dominio
todavía no se puede migrar (`cosmiceaglejourney.com` sigue sirviendo el sitio
viejo). Todo lo de abajo está **mergeado a `main` y en producción**.

#### 1. El recorrido del sitio en capturas, y el visor

Ya existía `e2e/capturas.escritura.spec.ts` (el embudo, 19 pantallas). Faltaba
la mitad de adelante. Entró `e2e/capturas-sitio.lectura.spec.ts`: home, Nosotros,
Experiencias, Contenidos y FAQs, **22 pantallas**. Salida en
`~/Escritorio/things/cosmic-eagle-material/capturas-flujo-inscripcion/`, fuera del repo.

**Son dos recorridos con criterios opuestos y conviven a propósito.** El embudo
va con `reducedMotion: "reduce"` porque ahí importa el contenido del formulario.
El del sitio va con las animaciones **encendidas** y `"no-preference"` EXPLÍCITO
—Chrome headless trae `reduce` por defecto y sirve la versión aplanada—, la
captura se toma después de scrollear de verdad en pasos chicos, y es del
**viewport y no `fullPage`**, que reencuadra el documento y desarma los bloques
`sticky` que son justo lo que se quiere mostrar. `irA(sel, fraccion)` fotografía
un bloque de 400vh en varios momentos del efecto.

- **La cartelera es una marquesina infinita y nunca se estabiliza**: la
  comprobación de actionability de Playwright espera hasta el timeout, en
  `click()` y también en `hover()`, y `force: true` clickea en coordenadas
  viejas. Va `mouse.move` (dispara el hover que frena la pista) + `mouse.click`
  sobre el `boundingBox` releído.
- **Lleva dos juegos de tarjetas** para el loop, así que el primer `<a>` del DOM
  es la copia recortada contra el borde: hay que elegir la primera que entre
  entera en pantalla.

`e2e/armar-indice.mjs` pasó de página larga a **visor de a una pantalla por vez**
(flechas, contador, índice por capítulos, hash por paso). Cuatro trampas de CSS
que costaron rato: contar las filas del grid (cuatro hijos con `auto 1fr auto`
deja el lienzo en una fila implícita y la imagen desborda sobre el pie),
`max-height:100%` contra un padre de alto automático se ignora (el wrapper va
`height:100%`), `#indice button` se llevaba puesto el botón de cerrar, y el velo
tiene que ser opaco de verdad.

**La portada del visor adelanta lo que todavía no está** y avisa que el paso
«Cómo pagar» muestra los datos bancarios reales cargados en el panel.

Guardado en el skill `playwright-e2e-delivery` de brain-data.

#### 2. `/privacidad` y `/terminos` — ver `20260904140000_legal_documents.sql`

Los dos eran links **apagados** en el footer. Y Privacidad no era sólo un hueco
de navegación: el embudo pide datos de salud y no había página que dijera qué se
hace con ellos.

- **Sigue el patrón de `site_content`, NO el de `faqs`.** Ahí la cantidad la
  decide la clienta; acá la decide el código: hay dos documentos porque hay dos
  rutas. El `slug` es la PK, las filas las siembra la migración, y
  `authenticated` **no tiene insert ni delete ni siendo admin** — nadie borra
  /privacidad desde el panel y deja el footer en 404.
- **No hay borrador ni despublicado**: un aviso de privacidad escondido deja al
  sitio pidiendo datos de salud sin decir qué hace con ellos. Lo que se marca es
  `is_provisional`, que pinta un aviso en la página pública mientras el texto no
  pasó por revisión legal. Sale en `true`.
- **Se siembran CON texto**, al revés de `faqs` y `payment_methods`: ahí el
  contenido era un dato que sólo tiene la clienta, acá es la descripción de algo
  que ya sabemos. Todo lo técnico que afirma es cierto del sitio de hoy
  (permisos por fila, bucket privado con URLs firmadas a 10 min, las respuestas
  de salud fuera de `my_applications`) — **si eso cambia, el texto cambia**.
- Reusa `ArticleBody` y `parseArticleBody` tal cual. **No lleva `PageHero`**: el
  resto del sitio abre con imagen a pantalla completa y acá eso obligaría a
  scrollear una pantalla para buscar un dato puntual. El `Reveal` observa sólo el
  encabezado, por lo mismo que `/faqs`.
- Panel en `/admin/legales`, sin botón de nuevo ni de borrar.
- **Falta completar cuatro corchetes**: `[casilla de contacto]`,
  `[nombre legal de la organización]`, `[ciudad y país]` y `[país]`. El último
  define qué ley aplica (Ley 19.628 chilena vs. RGPD, que trata la salud como
  categoría especial).

Hay un borrador previo en `~/Escritorio/privacidad-datos-de-salud.txt`, ya
superado por la página.

#### 3. Las FAQs volvieron, y traen un tercer nivel

Sofía mandó el texto que se había perdido con `web-cosmic-journey-ES.md`, más una
foto del diseño aprobado. Todo en `docs/entregas/2026-09-04-sofia-faqs/`.

**Cargadas las 29** (13 de Sesiones, 16 de Viajes). Cinco ya estaban cargadas a
mano desde el panel: se respetaron y sólo se les completó el grupo.

- Migración `20260904150000_faq_group_label.sql`: `faqs.group_label`, **texto
  libre y no enum** —los grupos no coinciden entre los dos juegos, son un título
  de sección y no una taxonomía—. Nulo = pregunta suelta.
- **Ojo**: una columna nueva en `faqs` necesita entrar en los **grants por
  columna** o el panel no la puede escribir.

**Pendiente, y es lo que falta para que se vea como la foto**: `FaqList` no
dibuja el chip de grupo, así que hoy salen 29 preguntas en lista plana. Y **el
verde del chip no existe en la paleta** (todo el sistema de Julia es azul, oro y
crema) — está aprobado por Sofía, pero conviene que Julia lo sepa.

**Sin decidir**: si las FAQs van sólo en `/faqs` (que es para lo que se diseñó el
schema y ya funciona), si además se muestran dentro de `#sesiones` y `#viajes` de
`/viajes`, o si van a rutas propias.

#### 4. Corrección de Julia sobre About — SIN IMPLEMENTAR

Entrega en `docs/entregas/2026-09-04-julia-about/`. Es la segunda pantalla de
`#about` (el párrafo que se destila). Tres cambios:

1. **El fondo pasa de degradé a imagen fija a pantalla completa, sin velo.** Es
   un slot nuevo de `site_content` + `BackgroundMedia`. El "sin velo" es decisión
   de diseño explícita; la legibilidad sobre el asset real hay que conversarla.
2. **`KEYWORD_START_OFFSETS` (hardcodeado, `ScrollStory.tsx:55`) se tiene que ir.**
   Las posiciones se miden con `getBoundingClientRect()` y **se re-miden en cada
   frame** hasta que arranca la Fase 3: el contenedor es `sticky` y una medición
   única al montar da coordenadas de cuando la sección estaba debajo del
   viewport. El síntoma es que todas las frases parecen salir del mismo lugar.
   Es primo del bug de `useScroll`/`ViewTimeline` del 28/08.
3. **La lista final lleva degradé de tres colores por línea**
   (`#F9D78F → #B3964B → #F9D78F` con `background-clip:text`). Las palabras
   resaltadas *dentro del párrafo* siguen sólidas — dos reglas distintas que ella
   pide no fusionar.

La pantalla anterior (la frase "Un viaje hacia la evolución humana…") **no se
toca**.

#### 5. Auditoría de RLS

Chequeada contra producción: RLS activa en las 15 tablas y **una sola policy de
escritura alcanza a `anon`** en todo el esquema, la del newsletter, que es a
propósito. Los grants amplios de `anon` son los defaults de Supabase y quedan
inertes sin policy. `my_applications` sigue `security definer` con **sólo grant
de SELECT**, así que no se puede escribir puenteando la RLS.

**Accionable**: la protección de contraseñas filtradas está apagada en el
dashboard de Supabase. Es un toggle y acá la gente se crea cuenta con contraseña.

#### 6. Resend, de quién es la cuenta

Confirmado el criterio del 03/09: la crea **una casilla de ellas**, del dominio y
compartida, no la personal de nadie. Hay que pedir tres cosas distintas que se
confunden: la casilla dueña de la cuenta, **el acceso a Cloudflare** (camino
crítico, y la misma llave para mudar el sitio después) y que confirmen que
`contacto@cosmiceaglejourney.com` existe, porque es el `reply_to` de todo y
Resend no tiene bandeja de entrada. Recordatorio: el subdominio de envío **no
puede ser `mail.`**, ya existe como CNAME al sitio viejo.

### Sesión del 2026-09-05 — el desplegable de «Nosotros» y los títulos solos

Dos pedidos de la reunión del 04/09, los dos de navbar.

**1. «Nosotros» también despliega**, con el mismo panel que Experiencias (filete
dorado, rombo, flechas), y sus hijos son atajos a las sub-secciones de la propia
página: Nuestro enfoque, Nuestro propósito y Quiénes somos. El cierre (`#vision`)
queda afuera a propósito: es un llamado a la acción, no una sección de contenido.

- **Ojo con el nombre del ancla**: `#enfoque` ya estaba tomado por la pantalla de
  las cuatro palabras (Liberar / Recordar / …), que es a donde apunta el hint del
  hero. Por eso la sección «Nuestro enfoque» estrenó **`#nuestro-enfoque`** en vez
  de renombrar la otra, que hubiera roto el hint.
- **El scroll asistido no necesitó código**: `scroll-behavior: smooth` en `html`
  ya estaba, y el `scroll-padding-top` del 02/09 es el que evita que el navbar
  opaco tape el arranque. Medido en el browser: los tres anclajes frenan exacto a
  96px del top, que es el alto de la barra.

**2. El desplegable lleva SOLO títulos.** Se fue la descripción de los dos ítems
de Experiencias ("Encuentros de un día para ir más profundo" / "Experiencias de
una semana en portales sagrados"), que venía del mockup aprobado de Julia
(`.dropdown-desc`). Con los ítems en una línea la caja quedaba vacía: se angostó
de 22 a 17rem y el ítem pasó a una línea centrada con su flecha.

- **El copy no se borró**: sigue en `TRIP_TYPES.description` (`constants.ts`) con
  un comentario de que ya no se muestra en el navbar. Es texto de la clienta y el
  bloque de `/viajes` puede quererlo; si sigue sin uso, se borra.
- El drawer mobile lo tomó solo: ya dibujaba los hijos indentados bajo el padre,
  así que Nosotros los lista sin tocar nada.

Verificado: `tsc`, lint (queda el warning previo del `<img>` del avatar), build de
producción, los **38 tests públicos en verde**, y medición en Chrome real a
1440×900 y 390×844 — los dos paneles con sus ítems y hrefs, los tres anclajes
frenando bajo el navbar, y el drawer listando los cinco hijos.

### Sesión del 2026-09-05 (bis) — el embudo se pone al día: estilo nuevo y consentimiento

#### 1. Las pantallas del embudo dejaron el fondo viejo

Reporte de Ignacio: los formularios y "Cómo pagar" seguían en el azul oscuro de
antes mientras el resto del sitio es más claro. Era exacto: `glass-card` sobre el
tramo **negro** del degradé del `body`, que es el fondo más oscuro que tiene la
página, justo donde caen esas rutas.

La referencia ya estaba en el repo: **la pantalla de acceso que entregó Julia el
27/08** es el único formulario que ella diseñó. Los estilos se mudaron de
`src/app/cuenta/fields.ts` a **`src/components/forms/styles.ts`** (el de /cuenta
quedó como reexport) y ahora los comparten los dos lados: filtro corto,
formulario de salud, consentimiento, pantalla de estado, Cómo pagar, "Para tu
llegada" y **la cuenta con sesión**, que era el único lugar donde `/cuenta`
cambiaba de estilo entre estar deslogueada y logueada.

- **La sección pinta su propio fondo azul** (`funnelSurface`), en el `main`.
- **No llega hasta el celeste `#0079b3`** como sí hace el acceso: ahí la sección
  mide una pantalla, acá el formulario mide tres y el texto blanco al 75% se
  quedaría sin contraste en todo el tramo final (regla del 28/08).
- **No se inventó ningún hex**: los dos azules son los de la pantalla de acceso.

Siguen con el sistema anterior el detalle público de una experiencia y
`/contenidos`: son las dos que Julia todavía no rediseñó.

#### 2. El consentimiento informado — ver `docs/CONSENTIMIENTO.md`

Faltaba desde siempre y era lo que Sofía marcó al revisar el flujo. Ignacio pasó
el **link del formulario de Google que usan hoy** y de ahí salió el texto: los
cinco bloques, las cuatro confirmaciones y la firma, **literales**. Quedaron
transcriptos los **dos idiomas** en el doc; el inglés no se implementa (no hay
i18n) pero ya no hay que volver a extraerlo.

Migración `20260905160000_consents_flow.sql`, aplicada y verificada contra
producción. **No agregó columnas**: el schema del 25/07 ya calzaba. Lo que
arregló es el permiso, que se había escrito cuando no había pantalla:

- **El insert exige la solicitud propia y aprobada.** Antes alcanzaba con
  `auth.uid() = user_id`: cualquiera podía firmar apuntando al `application_id`
  de otra persona, o al suyo sin estar aprobado.
- **`user_id` y `trip_id` los pone un trigger** leyendo la solicitud. Eran
  redundantes con `application_id` y podían quedar colgados del viaje
  equivocado sin que ninguna policy lo notara.
- **Un consentimiento firmado es inmutable**: se revocó UPDATE y DELETE a
  `authenticated`, **que incluye al admin**. Si hay que corregirlo, se firma de
  nuevo.
- **Ojo con el orden trigger/policy** (medido, no deducido): un trigger BEFORE
  corre **antes** de que se evalúe el `with check`, así que la RLS ve la fila ya
  corregida — un insert con el `user_id` de otra persona sobre una solicitud
  propia **pasa**, porque el trigger lo reescribe primero. Lo que sostiene la
  seguridad acá es `owns_approved_application`, no el `auth.uid() = user_id`.

En el código: `/viajes/[id]/consentimiento`, el texto en **`src/lib/consent.ts`**
con `CONSENT_VERSION` (se sube cuando la clienta cambie una frase), y en la fila
se guardan **las etiquetas literales** de lo que se aceptó, no sólo el tildado —
el panel lista las guardadas, no las del código.

- **Va después del formulario de salud**, no antes: una de las cuatro
  confirmaciones dice "he rellenado el formulario de salud obligatorio". A una
  primeriza que no lo mandó, la página la manda ahí.
- **Lo firma todo el mundo**, a diferencia de la etapa 2, que sólo existe para
  las primerizas.
- **Las cuatro confirmaciones son obligatorias**: en Google el grupo es
  "requerido", que ahí significa *al menos una*.
- **La fecha la pone el servidor.** El formulario la pide escrita a mano y una
  fecha declarada por quien firma no sirve como registro.
- El correo **[4A]** ya no nombra sólo el formulario de salud: se dispara también
  cuando falta sólo la firma, y el texto cambia según qué falte. Vamos **11 de
  las 15 comunicaciones**, y [4] queda destrabado.

**Falta que Estela y Sofía confirmen que ese es el texto vigente**: se extrajo del
formulario publicado, no de un documento que ellas hayan mandado. Y quien firma
no se lleva ningún comprobante — no hay PDF ni copia por mail.

Verificado: `tsc`, lint, build, la RLS probada con `set role` contra la base real
(firma propia OK, solicitud ajena y solicitud sin aprobar rechazadas, el trigger
corrigiendo el viaje equivocado y la fecha, update del admin bloqueado, `anon`
sin grants, el índice único), filas de prueba borradas, y **el embudo completo
corrido de punta a punta** con el consentimiento adentro (los dos specs de
escritura en verde). Las capturas del recorrido pasaron de 19 a 22.

#### 3. Los correos, al azul nuevo

Pregunta de Ignacio: si los mails tenían la paleta nueva. No — estaban en la
vieja **entera**, los mismos hexes que acabábamos de sacar del embudo (fondo
`#05060a`, tarjeta `#131410`, oro `#e3c37d`).

**No fue un olvido puntual, es estructural**: un correo no puede importar
Tailwind ni leer los tokens del `@theme` —los clientes de correo no cargan hojas
externas—, así que la paleta está **copiada a mano** en `src/emails/BaseLayout.tsx`.
Cuando cambió el sistema visual, esa copia se quedó atrás. Queda anotado en
`docs/EMAIL.md`: si el sitio vuelve a cambiar de paleta, ese archivo hay que
tocarlo a mano, no se entera solo.

Ahora son los colores del embudo y de la pantalla de acceso. Detalles que no son
cosméticos:

- **Los dos grises no son hexes inventados**: son el blanco translúcido del
  sitio (14% del borde, 65% del texto secundario) **aplanado sobre el azul de la
  tarjeta**. En un mail no se puede confiar en alpha.
- **El degradé dorado del botón NO se porta.** Outlook descarta
  `linear-gradient` y el botón se quedaría sin fondo, que es justo lo que las
  tres capas de `bgcolor` evitan. Va dorado plano, con la forma de píldora y las
  mayúsculas del sitio.
- **El cuerpo pasó a la sans.** Los mails eran Georgia de punta a punta; en el
  sitio el cuerpo es Montserrat desde el 02/09. Las dos familias van nombradas
  con su cascada de respaldo: **no se pueden cargar** (nada de `<style>` en el
  head, es una de las tres reglas de `docs/EMAIL.md`).

**Un bug de contenido que apareció al mirarlos renderizados**: el correo [7]
imprimía "Qué llevar: Ropa cómoda Una manta Botella de agua" en un renglón
corrido — el HTML colapsa los saltos de línea de un campo que la clienta carga
como lista. `Paragraph` tiene ahora `preLine`, que es lo que ya hacía a mano el
bloque de datos bancarios del correo de aprobación.

**`/api/preview-email?t=aprobada|formularios|datos`** abre un correo en el
browser con datos de mentira, para no tener que mandarlo. **En producción
devuelve 404** (verificado sobre el build).

Es el mejor momento para este cambio: todavía no salió ni un correo real (falta
verificar el dominio en Resend), así que nadie tiene uno viejo en la bandeja
contra el que comparar.

**Siguen con el sistema visual anterior** `/contenidos`, `/contenidos/[slug]` y
el detalle público de una experiencia (`/viajes/[id]`, el que más arrastra: 35
usos de tokens viejos). Son las tres páginas que Julia no rediseñó.

#### 4. El detalle de una experiencia, al sistema nuevo

`/viajes/[id]` era la página que más arrastraba del sistema anterior (35 usos de
tokens viejos). Se recompuso con las primitivas del rediseño, sin inventar nada:

- **Hero P1 a sangre** con la portada del viaje, en vez de la tarjeta redondeada
  dentro de una columna de 5xl. Todas las rutas públicas del rediseño abren con
  la imagen a pantalla completa; esta era la única que no.
- **El cuerpo va sobre `CreamSection`**, como `/viajes` y `/nosotros`: descripción,
  fichas de datos (tarjeta blanca con filete dorado en vez de `glass-card`, que es
  vidrio dorado sobre fondo oscuro y sobre crema no se ve), Programa y Qué incluye.
- **El panel lateral pegajoso se convirtió en banda de cierre** a todo el ancho,
  con el precio, la seña, las condiciones y el CTA. Es el remate que tienen todas
  las páginas nuevas. El CTA **no se pierde**: está también arriba, en el hero.
- `PageHero` sumó `eyebrow` (una fila de etiquetas arriba del título) para el tipo
  y el estado del cupo. Van **opacas y no translúcidas**: viven sobre una foto.

Verificado: `tsc`, lint, build, los 38 tests públicos, y medición en Chrome real
a 1440×900 y 390×844 — cero errores de página, la banda de cierre revela con el
umbral 0.25 (su ratio máximo alcanzable es 1.43 y 1.26, así que dispara sobrado)
y el resto del reveal se comporta como el de `/viajes`: reversible.

#### 5. `/contenidos`, el artículo y las páginas legales

Las últimas tres del sistema anterior. Con esto **no queda ninguna ruta pública
sobre el chrome viejo** (el degradé del `body`, que va del azul al negro).

- **La biblioteca va sobre `CreamSection`** y `ArticleCard` pasó a tarjeta blanca
  con filete dorado, como las fichas del detalle. El `glass-card` es vidrio
  dorado pensado para fondo oscuro y sobre crema no se ve. Los filtros
  siguen la misma paleta: activo dorado con texto azul, inactivo
  `on-primary-container` (el oro de acento no sirve como texto chico sobre claro
  — regla del 28/08).
- **`ArticleBody` sumó `tone`** (`dark` / `light`), porque la misma plantilla se
  lee sobre dos fondos. No se partió en dos componentes: es el mismo texto con la
  misma jerarquía, y duplicarlo garantiza que uno quede atrás en el próximo
  cambio.
- **`/privacidad` y `/terminos` también pasaron a crema.** Eran las lecturas más
  largas del sitio y estaban sobre el fondo oscuro.

**Ojo, la trampa del umbral otra vez** (la de `/faqs`): en la biblioteca **el
reveal observa sólo el encabezado**, no la sección. El ratio de intersección
máximo alcanzable es *alto de pantalla / alto del observado*, y acá el alto lo
decide la clienta —publica los artículos que quiera—. Con suficientes tarjetas la
sección nunca llegaría al umbral y, siendo reversible, la grilla quedaría
invisible **para siempre**. Medido: la grilla está en opacidad 1 al cargar y al
pie, en escritorio y en mobile. El artículo, por lo mismo, no lleva observador.

Verificado: `tsc`, lint, build, los 38 tests públicos y capturas reales de
`/contenidos`, un artículo, `/privacidad` y `/terminos` a 1440×900 y 390×844.

### Sesión del 2026-09-08 — la biblioteca con niveles, habilitaciones y códigos

Pedido de la organización: habilitar desde el panel a los inscriptos a un viaje a
leer los contenidos, que exista un código, y poder elegir qué ve un visitante sin
sesión. Es lo que faltaba de `docs/BIBLIOTECA.md` §1.4 y **cierra el conflicto de
§3** (código de Julia vs. cuenta de Sofía), abierto desde el 15/08. Detalle
completo en **`docs/ACCESO_CONTENIDOS.md`**. Migración
`20260908160000_content_access_levels.sql`, aplicada y verificada contra
producción.

- **Escala de tres niveles** (`publico < miembros < programa`), y el **orden de
  declaración del enum es el orden de comparación**: las policies escriben
  `access_level <= private.content_level()`. Si se suma un nivel, va en su lugar
  de la escala, no al final.
- **Cada artículo declara qué nivel pide** (desplegable «Quién puede leerlo» en
  `/admin/contenidos`). El default de uno nuevo es `miembros` y no `publico`:
  equivocarse hacia adentro se corrige con un click, hacia afuera es contenido
  del programa publicado sin querer. **Avisarle esto a la clienta.**
- **El gate va en la RLS**, como los borradores desde el 18/08. Verificado
  sirviendo el sitio de verdad: el cuerpo de un artículo cerrado no aparece en el
  HTML.
- **Pero las portadas de lo cerrado son públicas**, porque §1.4 y el mockup de
  Julia piden candados y no ausencia. Eso no lo puede hacer una sola policy —o la
  fila sale o no sale—, y de ahí la vista **`articles_public`** (metadatos sin
  `body`). La página del artículo cerrado **existe igual** y muestra el muro:
  un 404 sacaría del buscador una ficha que sí es pública.
- **Ojo, otra vez**: una vista definer también *escribe* como su dueño. Sólo se
  le otorgó SELECT.
- **`content_grants` es la habilitación, y sale sola de la aprobación**
  (migración `20260908190000`, corrección del mismo día: el formulario que había
  primero —elegir nivel, escribir una nota— **no se iba a llenar**, y repetía una
  decisión ya tomada). Lo que sigue siendo a mano es *aprobar*. Se revoca
  marcando `revoked_at`, no borrando, y **`on conflict do nothing`**: si la
  quitaron a mano, volver a pasar por «aprobada» no la resucita. Es
  **independiente de la solicitud**: la persona la conserva después del viaje, y
  el botón queda para las dos excepciones (quitarla, o darla sin solicitud
  aprobada). **El umbral es la aprobación y no el pago**: el material de
  preparación se necesita antes de viajar.
- **`access_codes`: uno por viaje o tanda, no por persona** (decisión de
  Ignacio). Lo escribe ella —tiene que ser decible por WhatsApp— con tope de usos
  y vencimiento. **Canjearlo NO es una forma de entrar**: exige sesión y sólo
  escribe una fila en `content_grants` para esa cuenta. Así conviven el modal
  dorado de Julia y la recomendación de Sofía.
- **Nadie que no sea admin puede leer `access_codes`**: listarla es poder canjear
  cualquier código. El canje lo resuelve `public.redeem_access_code`, definer.
  Un código apagado responde igual que uno inexistente, para no confirmarle a
  quien prueba códigos que acertó uno.
- Sección nueva **`/admin/acceso`**: los códigos y la lista de personas
  habilitadas. `content_grants.user_id` apunta a `auth.users` y no a `profiles`,
  así que **PostgREST no puede embeber el perfil**: se cruza en la página.

Verificado: `tsc`, lint, build, la RLS entera con `set role` (nueve casos, ver
el §6 del doc), y el muro servido por `next start`. Filas de prueba borradas. Los
dos advisors nuevos (`lint 0010` por la vista y `lint 0029` por la función de
canje) son a propósito.

**Sin verificar end-to-end** (requiere sesión de admin, la hace Ignacio):
aprobar una solicitud y ver a esa persona habilitada, y crear un código desde
`/admin/acceso` y canjearlo con otra cuenta. **Los tests del panel no se
pudieron correr**: el puerto 3000 lo tenía un `next dev` con trabajo en curso, y
Playwright corrió contra eso. La geometría de `/cuenta` en producción se midió
igual y está bien.

**Lo que NO entró**: el rediseño de `/contenidos` que muestra el video de Julia
(acordeón de tres niveles, navegación tipo Netflix) sigue sin implementarse — el
muro se compuso con las primitivas que ya existen. Y el **Manual Evolutivo**
sigue sin existir: sus tres etapas no son tres niveles de acceso sino tres
cuerpos de contenido, y entregarlas por etapa pide otra definición de Sofía.

### Sesión del 2026-09-08 (bis) — auditoría de la home: la pantalla en blanco y el texto recortado

Reporte de Ignacio, con captura: en el relato de la home «sólo se ve desde
*descubrir que*, el resto no se ve». Auditado en Chrome real midiendo el DOM a
seis tamaños, no a ojo. Eran **dos defectos distintos**, y ninguno era nuestro:
los dos están también en el motor aprobado de Julia.

**1. El texto del relato se recorta en pantallas bajas.** El bloque vive en un
sticky de `100svh` con `overflow-hidden` y centrado en flex: cuando no entra, se
come líneas arriba y abajo y **no hay scroll que lo recupere**. Medido a 1440 de
ancho: a 660px de alto ya no entra, y a 578px se comía dos líneas arriba — el
párrafo arrancaba exactamente en «comenzamos a descubrir que», que es el síntoma
que reportó. Se dispara con la ventana a media pantalla, con el zoom del browser
arriba del 125% o en un portátil bajo.

- Arreglado haciendo que la medida del texto siga **también al alto**:
  `min(1.9vw, 3.1vh)` y el margen entre párrafos con la misma regla. En una
  pantalla normal manda el ancho y el tamaño es exactamente el de antes (22px a
  1440 y a 1885, 15,2px en mobile); sólo cuando la pantalla es baja toma el
  mando el alto. Verificado: recorte cero a 1885×810, 1440×900, 1346×578,
  1280×600, 390×844 y 360×640.
- **Es el modo de falla a chequear en cualquier sección de `100svh` con
  `overflow-hidden`**: compila igual, se ve bien en el monitor del que la
  escribió, y recorta sin avisar en el del que la mira.

**2. Media pantalla en blanco entre la frase manifiesto y el relato.** El
progreso del scroll-story vale 0 hasta que la sección llega al techo de la
pantalla, y con los tres párrafos arrancando en opacidad 0 quedaba un tramo sin
un solo texto legible: **500px a 1440×900, 400px a 1885×810 y 500px a 390×844**,
medidos barriendo el documento de a 100px. La captura que mandó Ignacio era justo
ese tramo.

- El mismo barrido sobre `homepage_correccion.html` da el mismo vacío, o sea que
  **viene del motor de Julia. Avisarle.**
- Arreglado dejando el **primer párrafo visible desde el arranque**; los otros dos
  se reparten el tramo de la fase 1. Así la sección entra desde abajo con el
  texto ya puesto. Es la única desviación del motor aprobado, y la destilación no
  se pierde: siguen entrando dos párrafos con el scroll y **las fases 2, 3 y 4 no
  se tocaron** — verificado que los 7 tramos siguen dando los mismos valores que
  el mockup en cada punto del recorrido.

**3. «Voces de Luz» se recortaba a sí misma.** Con `h-[100svh]` fijo, una
pantalla baja no achicaba nada —la cabecera es `shrink-0` y la franja de imagen
tiene `min-h`— sino que se comía 127px por abajo, y lo que se perdía era la
franja entera (medido a 1346×578 y 1280×600). Pasó a `min-h-[100svh]`: crece sólo
en esos casos y a 900 y a 844 sigue midiendo exactamente una pantalla, que es
como se verificó el 03/09.

Verificado: `tsc`, lint (los 2 errores de `multimedia/SlotEditor.tsx` y los
warnings de `<img>` son previos), build de producción, y en Chrome real a seis
tamaños — cero recortes, cero tramos en blanco, cero errores de consola, sin
scroll horizontal y el viaje de las cuatro palabras aterrizando alineado en los
tres anchos.

**Lo que queda anotado y no se tocó**: en mobile angosto (360px) el
`line-clamp-6` de la tarjeta de testimonio corta unas dos líneas de un testimonio
real. El alto de esa tarjeta es spec de Julia y el tope de 250 caracteres ya es
una concesión, así que **es decisión de ella**, no un arreglo nuestro.

### Sesión del 2026-09-09 — la frase que se leía dos veces

Ignacio mandó tres capturas de **producción** con lo que se rompe en la home,
marcado en rojo. Auditado en Chrome real midiendo el DOM a 1440×900 y 390×844,
no a ojo. Eran tres cosas distintas y **ninguna era un bug nuestro**.

**1. Los 400px de pantalla vacía ya estaban arreglados, pero sin pushear.** El
fix del 08/09 (primer párrafo encendido desde el arranque) vivía en el working
tree. Medido con un barrido del documento de a 50px, contando sólo texto dentro
del `<main>` con opacidad efectiva > 0,15: producción tenía **400px sin un solo
texto legible** a 1440×900 (y 1450→1800) y **350px** a 390×844; con el fix,
**cero** en los dos tamaños. Entró en este commit.

**2. La frase resaltada se leía DOS VECES, y es el hallazgo de la sesión.** La
copia dorada que viaja al centro entraba encima de su gemela del párrafo:

| progreso | opac. párrafo | opac. lista | distancia original↔copia |
|---|---|---|---|
| 0,56 | 0,96 | 0,17 | **5–11px** ← la copia aparece pisada |
| 0,60 | 0,78 | 0,83 | 24–54px, las dos legibles |
| 0,72 | 0,26 | 1 | 83–184px, las dos legibles |
| 0,78 | 0 | 1 | 112–248px (fin del viaje) |

**378px de scroll con las dos versiones legibles a la vez.** El motivo es que
la lista sube de 0 a 1 en 0,06 de progreso mientras el párrafo tarda 0,23 en
apagarse — eso es literal del mockup —, pero ahí no molestaba: las copias salían
de **cuatro offsets inventados**, lejos de su original. Desde que los offsets se
**miden en vivo** (corrección de Julia del 04/09), cada copia arranca justo
encima de su gemela. O sea que lo destapó un arreglo anterior, no una desviación.

Arreglado con `KEYWORD_HANDOFF`: la frase del párrafo se apaga **en el mismo
tramo corto (0,06) en que entra su copia**. Se lee como que la frase se despega
del texto y deja su hueco. Medido después: original 1 → 0 y copia 0 → 1 en el
mismo tramo, y queda **un solo punto de cruce** (54px de scroll, las dos al 50%),
que es un fundido cruzado normal y no lectura doble.

- **El resto del párrafo NO se tocó**: sigue apagándose lento hasta 0,78, que es
  lo que pide el mockup. Lo que se adelanta es sólo la frase que tiene un doble
  en pantalla.
- **Apagar la fuente no estropea la medición**: `opacity` no toca el layout, y
  además `measure()` sólo corre mientras el progreso no llegó a `PHASE2_END`.
- **De paso quedó a la vista que el viaje es cortísimo**: 112px para "Potencial
  Evolutivo" y 248px para "Sabiduría Cósmica". Los offsets inventados de Julia
  eran de ~180-190px verticales; al medirlos de verdad resultó que las frases ya
  estaban casi donde aterrizan. **Es diseño, no bug** — si se quiere más viaje,
  lo decide ella.

**3. El aire arriba de la frase manifiesto NO se tocó** (decisión de Ignacio). Es
fiel al mockup (`.about-statement`: `min-height:100vh` + `align-items:center`),
pero medido son **384px de aire arriba y 384px abajo para 132px de texto** a
1440×900 (341/341 sobre 161px en mobile): el 85% de esa pantalla es vacío. Se
nota porque arriba tiene un hero a pantalla completa y abajo otro bloque
centrado. **Es decisión de diseño de Julia y hay que consultárselo con estos
números**, no arreglarlo por nuestra cuenta.

**Anotado y sin arreglar — la home tira un error de hidratación con «reducir
movimiento» activo** (React #418, verificado que **ya está en producción**, es
previo). `ScrollStory` devuelve un árbol distinto cuando `reduced`, y
`useReducedMotion` no puede saber la preferencia en el servidor. Acá no deja nada
invisible —React regenera el subárbol y se ve bien, medido: cero elementos por
debajo de 0,15— así que no es el bug del 03/09 en `Reveal`, pero es la misma
grieta: la cura es que el árbol sea el mismo y sólo cambien las transiciones.

Verificado: `tsc`, lint, build de producción, medición sobre el build servido a
1440×900 y 390×844 (cero tramos vacíos, un solo cruce en el relevo, cero errores
de página), capturas de antes/después del punto exacto del recorrido, y los tests
públicos.

### Sesión del 2026-09-09 (bis) — la tipografía del manual de marca

Sofía mandó el **manual de marca** (`MANUAL DE MARCA/`, copiado el mismo día a
`entregas-sofia/2026-09-09-manual-de-marca/`) y dijo que Julia no había aplicado
bien las tipografías. Tenía razón: **no coincidía ninguna de las dos.**

| rol | manual | sitio (hasta hoy) |
|---|---|---|
| titulares | **LTC Goudy Old Style** | Domine |
| texto | **Dolly Pro** | Montserrat |

**Las dos del manual son de pago y los archivos que llegaron son piratas** — leído
en los metadatos de los OTF: Goudy es de **P22/Lanston**, con licencia de
escritorio de 5 equipos y *embedding* sólo "Print and Preview"; Dolly es de
**Underware** y los archivos son builds de Adobe Typekit con su EULA adentro
(*"requires a purchased Underware End User License Agreement"*). Los cinco se
llaman `fonnts.com-...`, que es un sitio de descargas pirata. Una licencia de
escritorio **no cubre webfont**, y un `@font-face` publica el archivo para que lo
baje cualquiera. **No se pueden servir.**

Se aplicó la salida libre, que Ignacio aprobó:

- **Display → `Sorts Mill Goudy`** (Google Fonts), digitalización del mismo
  original de ATF. En el cotejo lado a lado es casi indistinguible del specimen
  del manual.
- **El cuerpo sigue en Montserrat.** Montserrat **no está respaldada por el
  manual** (la carpeta `Tipografías/Montserrat` viene vacía y la sans con la que
  está maquetado el documento no es Montserrat ni Poppins — comparado), pero
  cambiar el cuerpo a serif toca el sitio entero y **Julia cerró Montserrat
  explícitamente el 02/09**. Es un desacuerdo entre el manual y la diseñadora, y
  lo resuelven ellas.
- **`manual_de_marca_cosmic_eagle_3.pdf` (enero 2026) está TRUNCADO**: pesa
  exactamente 4 MiB, una descarga cortada. Hay que pedirlo — es la versión más
  nueva y podría cambiar esto.

**Sorts Mill Goudy sólo existe en peso 400** (el bold de Goudy Old Style era una
fuente aparte y no se digitalizó) y el sitio tiene **49 titulares con
`font-bold`**. En vez de tocarlos uno por uno va **`font-synthesis-weight: none`**
sobre la familia display en `globals.css`: sin eso el browser fabrica el bold
engordando el trazo, y un faux bold sobre una serif de estilo antiguo se ve
embarrado. Con la regla rinden en regular, que es como el manual muestra los
titulares.

#### El bug que destapó el cambio: los resaltados se veían "en minúscula"

Reportado por Ignacio en tres lugares. **Sorts Mill Goudy tiene la altura de x
mucho más baja que Montserrat**, así que cualquier texto en `font-display`
metido DENTRO de un renglón de Montserrat queda visiblemente más chico, como si
estuviera en otro cuerpo. Pasaba en:

- la palabra clave del relato de la home (`KEYWORD_CLASS` de `ScrollStory`),
- los `<strong>` de "Nuestro propósito" en /nosotros,
- los `<strong>` del bloque de Experiencias.

**La regla que sale de esto: un resaltado dentro de un párrafo no cambia de
tipografía, sólo de color y peso.** Es además lo que dice el mockup de Julia
(`.keyword{color:var(--dorado-claro);font-weight:600}`, sin `font-family`), o sea
que el `font-display` era una desviación nuestra que con Domine casi no se
notaba. Medido después: resaltado y párrafo en Montserrat, mismo `font-size`, y
lo único distinto es el peso (600) y el color. **No vuelvan a ponerle
`font-display` a un resaltado en línea**; sí lo llevan las frases sueltas que
ocupan su propio renglón (la lista que viaja al centro, las citas), donde el
cambio de familia es el efecto.

#### Un solo botón, y los testimonios sin caja

De la captura `cuadrados.png`: "demasiados rectángulos y tres botones distintos".

- **`CtaLink` sumó la variante `outline`**, que es el botón que eligió Sofía (el
  "Explorar próximas sesiones" del panel de la home, `.sv-btn` del mockup):
  contorno fino del color del texto y nada de degradé dorado. Va con
  `border-current` porque el mismo botón vive sobre el panel azul y sobre el
  dorado. Los tres botones de ese sector quedaron iguales — se fueron la píldora
  dorada de "Ir más profundo" y el contorno distinto de "Ir más allá".
- **Los testimonios perdieron la caja** y ganaron dos flechas de trazo 1px.
  `TestimonialViewer` es nuevo y lo comparten los **tres** juegos: "Testimonios"
  de la home, "Nuestros Sanadores" y "Nuestros Viajeros". En Experiencias eso
  **reemplaza al carrusel horizontal de tarjetas**: no alcanzaba con sacarle el
  borde, porque ahí la caja era lo único que separaba un testimonio del
  siguiente. `TestimonialsSection` se quedó sin estado y **volvió a ser Server
  Component**.

#### La franja crema, y una trampa de Tailwind que ya nos costó dos veces

Debajo de cada banda de testimonios de /viajes colgaba una franja crema de 96px.
`CreamSection` la recibía con `className="pb-0"` y **eso nunca funcionó**:
`py-24` emite `padding-block` y `pb-0` emite `padding-bottom`, y entre dos
utilidades de la misma especificidad decide el **orden de la hoja generada**, no
el orden en que se escriben las clases — ahí gana `py`. Medido: `padding-bottom`
computado en 96px teniendo `pb-0` puesto.

Ahora el padding se arma dentro del componente con la prop **`flushBottom`** y no
se pisa desde afuera. **Es la misma trampa que ya documenta `CtaLink` con el
`display`**: en este proyecto, pasar por `className` una utilidad que compite con
una que el componente ya trae no funciona — hay que resolverlo adentro.

#### /nosotros volvió al orden acordado

El recorrido pasó a **cuatro palabras → Quiénes somos → Nuestro propósito →
frase sobre imagen → Nuestro enfoque → cierre**, y el menú lo sigue.

**Ojo, esto ya se revirtió una vez por error.** El 08/09 el desplegable tenía
este orden y una sesión lo "corrigió" (commit `570040e`) para que siguiera al de
la página, tomándolo por un descuido cuando era una decisión de Ignacio. Queda
advertido en `constants.ts` y en el encabezado de la página: **el menú y la
página van juntos, y los manda este orden.**

Dos cosas que el reordenamiento rompió y hubo que arreglar:

- **Los botones de "continuar" encadenan el recorrido** y apuntaban al orden
  viejo. Ahora van relato → propósito → frase → enfoque → cierre, y "Nuestro
  enfoque", que pasó a ser la última pantalla de contenido, estrenó el suyo.
- **Los símbolos dorados se centran en runtime entre dos textos que nombran por
  `id`**, y esos textos cambiaron de lugar: el símbolo 1 se calculaba contra el
  título de "Nuestro enfoque", que quedó 4000px más abajo, así que terminó
  flotando en medio del relato azul (medido: top 3785, dentro de `#somos`). Se
  reanclaron al **borde de la sección siguiente** en vez de a un texto. Con el
  orden nuevo **ya no hay dos pantallas crema seguidas**, así que el símbolo dejó
  de ser separador entre dos y pasó a rematar la suya.

Verificado: `tsc`, lint, build de producción, y medición en Chrome real a
1440×900 — el orden y las posiciones de las seis secciones, los símbolos dentro
de su pantalla (1534 y 5012), las tres anclas frenando bajo el navbar, la franja
en 0px, y resaltado y párrafo con la misma familia y el mismo cuerpo en /viajes
y /nosotros. Más los tests públicos.

**Pendiente de decidir con ellas**: si el cuerpo pasa a la serif que pide el
manual, el PDF truncado, y que los cuatro testimonios de "Nuestros Sanadores"
publicados en producción son **Lorem ipsum** — datos de prueba, no texto real.

### Sesión del 2026-09-11 (bis) — pedidos de Sofía y los indicadores que pisaban el texto

Cuatro cosas chicas, las cuatro medidas en Chrome real a 1440×900 y 390×844.

1. **El desplegable de «Nosotros» dice «Equipo»** (antes «Fundadora»). Cambia
   sólo la etiqueta: el ancla sigue siendo `/nosotros#estela` y el título de la
   pantalla sigue siendo "Estela, fundadora". Si esa sección suma gente, el
   título también tendría que cambiar.
2. **La frase del banner atmosférico de la home va en dorado**
   (`primary-container`), pedido de Sofía.
3. **Los testimonios de Experiencias funcionan como los de la home**: sin pase
   automático y sin puntos, o sea que sólo avanzan con las flechas. Se pidió
   para "Nuestros Viajeros" y se aplicó también a "Nuestros Sanadores" — son la
   misma banda en la misma página y que una pasara sola y la otra no se leería
   como una falla. Pasó a ser el **default** de `TestimonialViewer`; el pase
   automático sigue existiendo como prop, apagado en los tres juegos del sitio.
4. **Los indicadores de scroll de /nosotros caían encima del texto en mobile.**

**Ojo con buscar un texto que no está en el repo.** La frase del punto 2 la
carga la clienta desde `/admin/multimedia` (slot `home.atmos.text`) y vive en
`site_content`, no en el código: un `grep` del sitio no la encuentra, y lo que
sí aparece es una frase casi igual dentro del relato de la home, que es otra
cosa. Se resaltó la equivocada, y la pista que lo resolvió fue una captura.
**Antes de tocar un texto que el grep no encuentra, buscarlo en `site_content`.**

#### Los indicadores de scroll (punto 4)

Reporte de Ignacio: "los botones al pie de cada sección se aplastan con el texto
en mobile". Auditadas `/`, `/nosotros`, `/viajes`, `/faqs` y `/contenidos` a
390×844 y 360×640, con y sin `reduce`, buscando solapes de rectángulos.

Aparecieron **dos, los dos en /nosotros**: los indicadores «Estela» y
«Continuar» se metían **23px dentro del cierre en itálica** de "Nuestro enfoque"
y de "Estela, fundadora".

- **`ScrollHintButton` es `absolute`, o sea que no ocupa lugar**, y la sección
  tiene que reservarle el hueco con su propio padding. En escritorio no se veía
  porque esas secciones miden `100svh` y sobra aire; en mobile no tienen alto
  mínimo —las llena el texto— y quedaban 35px de padding para un elemento de 58.
  Ahora llevan `pb-[76px]` (12 del `bottom` + 46 que mide + 18 de aire) y el
  texto respira 19px en los dos anchos. Queda anotado en el componente.
- **Y salió la trampa de Tailwind por cuarta vez**: las dos secciones le pasaban
  `className="bottom-3 md:bottom-6"` al indicador y **nunca tuvo efecto** —el
  `bottom-8` del componente gana por orden de la hoja generada, no por orden de
  las clases—, así que el hueco real era de 78px y no de 58. Ahora va por prop
  (`bottomClassName`), como ya se había resuelto en `CtaLink` y `CreamSection`.
  Lo mismo hizo falta en `MediaStatement` para el color de la frase
  (`textColorClassName`), que competía con su `text-primary`.

En `/`, `/viajes`, `/faqs` y `/contenidos` no hay ningún solape. El único que
marcó la herramienta en la home es falso positivo: el botón "Explorar
experiencias" se apila sobre el párrafo del relato, pero cuando entra ese texto
ya está en opacidad 0.

Verificado: `tsc`, lint (los 2 errores de `multimedia/SlotEditor.tsx` son
previos), build de producción, y en Chrome real el color y el cuerpo de la frase
del banner, el aire bajo los dos indicadores a 390 y 360 de ancho, y las bandas
de testimonios (cero puntos, mismo testimonio después de 7s quietos —el
intervalo viejo era de 3— y avanzando al click).

### Sesión del 2026-09-16 — el cuerpo deja de ser gris y la home se ordena en bandas

Dos pedidos de Sofía, los dos sobre lo mismo: que el sitio se parezca al manual.

#### "Texto negro no es parte del manual"

Lo vio en el bloque de Sesiones Cósmicas de `/viajes`. Era `text-[#333]`, un gris
casi negro que venía de los HTML de Julia y que estaba en **todo** el cuerpo
sobre fondo claro: `/viajes`, el detalle, `/nosotros`, `/faqs`,
`/contenidos/[slug]`, y las primitivas `FaqList`, `ArticleBody`, `ArticleCard` y
`LegalPage`.

Ya existía la excepción: el 11/09 ella había pedido el mismo cambio en la banda
"Tecnología Humana" de la home y ahí quedó azul `#05125a`, con un comentario que
decía "es sólo acá, el resto del sitio sigue con el gris". **Ahora la regla es
para todo el sitio.** Medido sobre el crema `#fcedcd`: el azul da 14,62:1 contra
los 10,91:1 del gris, y sobre la banda dorada 5,95:1 contra 4,44:1 —o sea que de
paso arregla el único lugar donde el gris estaba abajo del mínimo AA—. Los
rótulos chicos sobre claro **no** cambian: siguen en el oro oscuro
`on-primary-container`, que es la regla del 28/08.

Los tres comentarios que decían que el gris seguía vigente quedaron corregidos.
Conviene avisarle a Julia: el gris era spec explícita suya (fix v3 del 03/09).

#### Una pantalla, un fondo (mobile, sólo la home)

Reporte de Sofía: en el teléfono "se ven muchos colores al mismo tiempo" entre
"Nuestro propósito" y Testimonios. **Medido a 360×740, 390×844 y 412×915** antes
de tocar nada, y era cierto: el panel doble, que en escritorio es Sesiones y
Viajes lado a lado, apilado en mobile daba **363px cada mitad** —el 40-49% de la
pantalla—, así que el azul del panel, el dorado del panel y la cola del azul de
"Nuestro propósito" entraban juntos. El banner de cierre (600px fijos) ocupaba
entre el 66% y el 81% y siempre se veía pegado a la franja dorada o al footer.

Son **dos capas y las dos hacen falta**; la segunda sola no sirve de nada:

1. **Cada banda mide una pantalla.** Los dos paneles llevan
   `max-md:min-h-[100svh]`; los dos `MediaStatement` de alto fijo (Atmosférica
   900px, Cierre 600px) llevan la prop nueva `mobileFull`, que en mobile los
   pone en `100svh` y deja el alto del mockup **de `md` para arriba**. Ese alto
   pasó a ir por variable CSS y no por `style`: un estilo en línea no tiene
   breakpoint y una clase `md:h-…` nunca le gana.
2. **El scroll se engancha al arranque de cada banda**, con
   `scroll-snap-type: y proximity` en `html` y `scroll-snap-align: start` en
   cada banda. `proximity` y **no** `mandatory`: el relato mide cuatro pantallas
   y su animación va atada al progreso del scroll, y con `mandatory` el dedo
   pelea contra el navegador adentro de ese bloque (verificado: con `proximity`
   avanza los 400px de cada empujón, sin tirones). La regla está acotada con
   `html:has(.snap-bands)` a la página que lleva la marca —hoy sólo la home—, y
   el `scroll-padding-top` del navbar ya valía también para el enganche.

**Un efecto secundario que había que arreglar**: el panel doble tenía **un solo
observador para las dos mitades**, porque en el mockup las dos cascadas arrancan
juntas. Con cada mitad midiendo una pantalla, la cascada del panel dorado se
jugaba entera fuera de pantalla y el usuario llegaba a un panel ya quieto. Ahora
hay un `Reveal` por panel; en escritorio no cambia nada porque los dos son
gemelos y están a la misma altura, así que el mismo umbral los dispara en el
mismo instante (verificado muestreando las opacidades: idénticas en los cuatro
muestreos).

Verificado en el browser, no a ojo: en los tres teléfonos, **parado en cada una
de las diez bandas se ve un solo fondo**; el panel doble tiene 497-601px de aire
y no recorta; un empujón corto vuelve al borde y uno largo avanza al siguiente,
siempre a un múltiplo de la pantalla; la cartelera abierta por hash mide 933px y
tampoco comparte pantalla; y en escritorio nada se movió (Atmosférica 900,
Cierre 600, panel doble 540 y `scroll-snap-type: none`).

---

---

### Sesión del 2026-09-17 (bis) — auditoría del panel antes de la reunión

Dos horas antes de una reunión con Sofía, un repaso del panel buscando bugs
silenciosos y contradicciones del flujo. Salieron quince; se arreglaron cinco, en
tres agentes paralelos repartidos por carpeta para que no se pisaran los
archivos. El resto está anotado abajo, sin tocar.

#### El "Próximo viaje" era el más viejo de la base

**Ninguna consulta de `trips` filtraba por fecha** — no había un solo
`.gte(...)` en el proyecto. El dashboard ordenaba ascendente y recortaba a 4, así
que la tarjeta "Próximo viaje" anunciaba el viaje **más antiguo** cargado: el
17/09 mostraba la Sesión en Buenos Aires del 5/9, terminada doce días antes. Lo
mismo en la home, en `/viajes` y en `/calendario`, donde las dos sesiones pasadas
seguían en cartelera como abiertas.

Va `todayUTC()` en `src/lib/trip-dates.ts` y `.gte("end_date", todayUTC())` en
las cinco consultas. **Sobre `end_date` y no sobre `start_date`**: un Viaje de
una semana que arrancó anteayer sigue en curso y tiene que seguir viéndose. Y en
UTC armado con `toISOString()`, no con los getters locales: alguien en -03 que
entra a las 22:00 ya está en el día siguiente en UTC, así que la cartelera se
correría un día entero según dónde corra el código. El filtro va en la consulta y
no en JS porque la home y el panel traen `limit`, y descartar después del límite
deja menos tarjetas de las publicadas. Ojo: la home y `/calendario` son ISR, así
que ese "hoy" queda congelado hasta que caduque la página.

De paso se cerró el alta: se podía postular por URL directa a un viaje terminado.
La página ya miraba `status`, pero no la fecha, y **el server action no miraba
ninguna de las dos** — esconder el formulario no alcanza, un server action es una
URL a la que se le puede postear a mano. El cierre es del **alta**, no de la
pantalla: quien ya postuló sigue viendo su estado completo, con la logística y
los medios de pago, que es justo cuando más los necesita.

#### Cuatro botones que mandaban un correo sin preguntar

"Aprobar", "Conversemos" y "Rechazar" salían con un click y el correo a la
persona se iba en el acto, irreversible. Ahora cada uno confirma **nombrando a la
persona y diciendo qué correo sale**; "Marcar como expirada" confirma igual pero
avisa que no se manda nada y que la persona sólo se entera si entra al sitio. Va
con `confirm()` del browser, que es el patrón que ya usaba `DeleteTripButton`: lo
que hacía falta era un freno, no una pantalla nueva.

#### El monto que se guardaba solo

El campo del pago arrancaba en `amountPaid || depositAmount || price`. Si Estela
apretaba "Marcar como pagado" sin tocar el número, la solicitud quedaba en `paid`
con el monto de la seña y el correo [3C] salía diciendo "tu pago está completo"
**con saldo pendiente**. Ahora arranca en lo efectivamente recibido, y hay un
aviso en rojo, antes de apretar, cuando el monto no cierra con el estado que se
va a marcar. No bloquea: puede haber un descuento acordado.

El segundo agujero era que **no había forma de corregir el monto sin cambiar el
estado**, porque los botones filtran el estado actual: un pago parcial que no
llega al total no se podía registrar en ningún lado. Va un botón que reenvía el
mismo estado; `markPayment` sólo manda correo cuando
`application.payment_status !== paymentStatus`, así que guardar así no remanda
nada. Efecto secundario aceptado: pisa `paid_at` con el `now()` del momento, que
pasa a leerse como "fecha del último pago registrado".

#### Dos pantallas que le mentían a Estela

El aviso rojo de revisión manual era un ternario: si había formulario de salud se
miraban **sólo** sus banderas. Un formulario extenso sin nada marcado hacía
desaparecer la alerta del filtro inicial aunque la persona hubiera declarado ahí
enfermedad grave o medicación en curso. Ahora las dos etapas **se suman** y cada
bandera dice de cuál viene — que es como disparan los dos triggers, uno por
etapa.

Y la sección "Formulario de salud" le decía a todo el mundo "todavía no lo
completó, lo puede cargar después del pago". A una **recurrente** eso la dejaba
esperando algo que no existe: el formulario extenso sólo lo llenan las
primerizas (`previous_ceremonies === 0`, el mismo criterio de `my_applications`,
del gate de `/viajes/[id]/salud` y de `notifyPaid`). Lo que sí le corresponde es
el consentimiento, y ahora lo dice.

#### Borrar un viaje fallaba en silencio

`applications.trip_id` y `consents.trip_id` son **ON DELETE RESTRICT**, así que
un viaje con solicitudes no se puede borrar. `deleteTrip` no miraba el error: se
confirmaba el diálogo, la página se revalidaba y el viaje seguía ahí sin que
nadie explicara nada. Ahora el `23503` sale como un mensaje que dice la causa y
la salida real —pasarlo a Borrador o Cerrado— y el botón pasó a `useActionState`
para que el texto llegue a la pantalla. De paso borra la portada del Storage
cuando el borrado sí funciona, que era otro huérfano.

#### Lo que quedó anotado y no se tocó

- **`capacity` es decorativo**: nada cuenta aprobados contra el cupo, ni en el
  panel ni en público. Es el "conteo por viaje" del boceto de Sofía.
- **La moneda no cierra**: `trips.price` está en USD y los dos rieles cobran en
  EUR y CLP, y `amount_paid` es un número sin moneda. Entra en las 5 preguntas de
  pagos sin responder.
- **Ningún viaje tiene `deposit_amount`**, así que "Registrar la seña" no aparece
  nunca y el correo [3A] no se dispara nunca: el camino de seña está vivo en el
  código y muerto en los datos.
- Revocar el acceso a contenidos y volver a aprobar **no lo devuelve**: el
  trigger inserta `on conflict (application_id) do nothing`. Y rechazar o expirar
  una solicitud ya aprobada no revoca el grant.
- El vencimiento de un código de acceso se guarda como medianoche UTC, o sea las
  21:00 del día anterior en Chile.
- `content_grants` en la ficha se lee sin filtrar por `level`.
- Dos sesiones con `price = 0.00` y dos "Sesión en Santiago" con título idéntico.

Verificado con `tsc --noEmit` y `pnpm build`, los dos en verde. **No se probó
apretando los botones**: la base no tiene ni una solicitud, así que el embudo no
se recorrió en el browser.

---

### Sesión del 2026-09-24 — el feedback del 23/09, con DeepSeek de por medio

Llegaron cuatro documentos de correcciones de la organización
(`docs/entregas/2026-09-23-feedback-org/`, sobre home, nosotros, viajes y
contenidos). Las de home, nosotros, header y el ajuste corto de viajes se
hicieron directo (`3106463`, `703e4fb`, `77482e1`, `9fecff7`).

Las dos que quedaban —el rediseño de `/contenidos` como biblioteca y el de
`/viajes` con filtros— eran trabajo pesado de UI, así que se armó un prompt
autocontenido con el texto literal de los dos documentos y se lo delegó a
**DeepSeek** para la implementación. Volvió con un reporte de lo hecho,
decisiones de diseño y verificación propia (`tsc`, `build`, chequeo en
browser).

**Control del reporte contra el repo real**, no contra lo que decía el
reporte: se releyó cada archivo tocado, se cruzó la vista `articles_public`
contra la migración que la define, se confirmó que `"multiline"` es un
`SlotType` válido, y se corrió `tsc --noEmit` + `pnpm build` de cero (no se
confió en el "verde" que reportaba DeepSeek). Todo cerró, con una excepción:
**el desplegable de "Experiencias" del header quedó con links muertos**. Los
hijos "Sesiones" y "Viajes" apuntaban a `/viajes#sesiones` y `/viajes#viajes`,
anchors que el `/viajes` rediseñado ya no tiene (ahora es una sola cartelera,
`id="cartelera"`, con filtro de estado en vez de dos bloques). El reporte no
lo mencionaba porque no tocó `constants.ts`.

Se resolvió cableando `?tipo=` como el resto del sitio ya hace con
`?categoria=` en `/contenidos`: la página de `/viajes` lee `searchParams`,
calcula el filtro inicial y se lo pasa a `ExperienceFilter`, que lo usa como
estado inicial y sincroniza cualquier cambio de vuelta a la URL con
`history.replaceState`. Los links del header pasan a
`/viajes?tipo=<valor>#cartelera` — deja de estar roto y de paso preselecciona
el filtro correcto, que es lo que el link siempre debería haber hecho.

Commits: `e385e9d` (contenidos) y `31da5d3` (viajes, con el fix del
desplegable incluido). `AGENTS.md` (auto-generado) y
`docs/entregas/2026-09-23-dns-cutover/` (fuera de alcance de esta sesión)
quedan sin commitear a propósito.

Quedó en el tintero, todo documentado como TODO en el código o en
`COPY_HUERFANO.md`: el copy exacto del botón de cada tarjeta de la cartelera,
el título de esa sección, la discrepancia "Retiro" (nueva) vs. "Viaje"
(`trip-type.ts`, sin tocar en esta pasada), la elección del juego de
testimonios y el destino final del banner de frase del medio que salió de
`/viajes`.

---
## Apéndice — el `CLAUDE.md` anterior al 2026-09-15

Las secciones de estado, estructura y diseño que tenía `CLAUDE.md` antes de la
poda, conservadas porque las sesiones de arriba las dan por contexto. **Están
superadas**: lo vigente es el `CLAUDE.md` de hoy.

## Estado actual (actualizado 2026-07-27)

- Supabase está integrado y en uso real: proyecto `hwayqsgwoaznfqofsyly`, `.env.local` con URL/anon key (gitignored, no en el repo), clientes tipados en `src/lib/supabase/` (`client.ts`, `server.ts`, `proxy.ts`), `proxy.ts` en la raíz refresca sesión
- Schema completo aplicado via migraciones (`supabase/migrations/`): `profiles` (+ `avatar_url`), `trips`, `applications_first_time`, `applications_returning`, `consents`, vistas `my_applications_*`, funciones `is_admin()`/`handle_new_user()` en schema `private`
- Bucket de Storage `avatars` (público, RLS por carpeta `{user_id}/...`) para foto de perfil, subida desde `/cuenta` con `AvatarUpload.tsx` + server action `updateAvatar`
- Auth funcionando en `/cuenta`: login + **registro** (email/password, toggle `?modo=registro`). Diseño: sin confirmación por mail — el gate real de acceso es la aprobación manual del admin. **Ojo**: el toggle "Confirm email" del dashboard de Supabase (Authentication → Sign In/Providers → Email) tenía este comportamiento activado por defecto y rompía el login (`email_not_confirmed` se mostraba como "Email o contraseña incorrectos"); se pidió desactivarlo — **verificar que siga desactivado** si vuelve a aparecer este síntoma. Login redirige directo a `/admin` si `profiles.is_admin`
- **Recuperación de contraseña implementada** (rama `dashboard`): `/cuenta/recuperar` → mail → `/auth/confirm` (canjea `token_hash` por sesión) → `/cuenta/nueva-clave`. Ver `docs/AUTH_EMAIL.md`. **Ojo**: falta configurar las plantillas y las redirect URLs en el dashboard, sin eso el mail no llega a ningún lado. El mailer que trae Supabase **solo entrega a miembros de la organización**, así que sirve para probar con la cuenta de Ignacio pero a la clienta no le llega nada: para eso hace falta SMTP propio. No hace falta tener el dominio: alcanza con un proveedor que verifique una casilla suelta. Las plantillas de mail hay que pasarlas a `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=...`; el `{{ .ConfirmationURL }}` default usa PKCE y se rompe si el mail se abre en otro dispositivo
- `/cuenta` logueado muestra **tarjeta de perfil** (avatar editable + nombre + email) y **panel de viajero**: viajes aprobados + tabla de "Mis solicitudes" con estado (via la vista `my_applications` + `trips`, sin exponer datos de salud; la columna "Paso siguiente" dice qué le falta a cada solicitud)
- Navbar (`Header.tsx`) muestra avatar + primer nombre en el link "Mi Cuenta" cuando hay sesión (fetch client-side, se actualiza con `onAuthStateChange`). Usa el **logo oficial** (`public/logo.png`, via `next/image`) en desktop, drawer mobile y footer. **No hay link "Inicio"**: al home se llega tocando el logo, tanto en el navbar como en la cabecera del drawer
- `/viajes` conectado a la tabla `trips` real (ya no es mock). La tarjeta entera linkea al detalle
- `/viajes/[id]` es la **página pública de detalle del viaje** (no requiere sesión): portada, estado, descripción y datos (fechas, duración, lugar, cupo, aporte) + `generateMetadata`. El CTA cambia según sesión: sin usuario va a `/cuenta?next=/viajes/{id}/solicitar`, con usuario va directo al form; si el viaje está `closed`/`completed` muestra aviso. **Ojo**: la policy `trips_select_public` deja leer *todos* los trips a `anon`, incluidos los `draft` — el filtro de borradores se hace en la página (404), no en RLS. Cualquier ruta pública nueva que lea `trips` tiene que filtrar igual
- Imagen de portada: `trips.image_url` + bucket `trip-images` (público, escritura solo admin via `private.is_admin()`), subida desde el form del admin (`uploadCover` en `admin/viajes/actions.ts`). Las tres lecturas (home, `/viajes`, detalle) hacen `trip.image_url ?? tripPlaceholderImage(trip.id)`, así que un viaje sin portada sigue funcionando. **Ojo**: `next.config.ts` tiene que listar el hostname de Supabase en `remotePatterns` o `next/image` rechaza las portadas — falla en runtime, no en build
- **Ojo con los grants de columna** (bug corregido el 2026-07-31, migración `20260731210000_fix_profiles_is_admin_grant.sql`): `revoke update (col) on tabla from authenticated` **no hace nada** si el rol tiene `UPDATE` a nivel tabla — Postgres avisa por WARNING y sigue. Así quedó abierta durante días una escalada de privilegios: con la policy `profiles_update_own` cualquier usuario logueado podía `update profiles set is_admin = true where id = auth.uid()` desde el browser. La forma correcta es `revoke update on <tabla> from authenticated` y después `grant update (<columnas permitidas>)`. Aplica a cualquier columna sensible que se agregue más adelante
- **Ojo con los buckets públicos**: una policy de SELECT abierta sobre `storage.objects` **no** hace falta para leer por URL (esa lectura no pasa por RLS) y lo único que habilita es listar el bucket entero (advisor `lint 0025`). En `trip-images` el SELECT está restringido a admin, que igual lo necesita porque el upsert de Storage exige INSERT + SELECT + UPDATE. `avatars` todavía arrastra la policy abierta, pendiente de corregir igual
- **La inscripción tiene dos etapas** (2026-08-19): `/viajes/[id]/solicitar` es el filtro corto que llenan todos, y `/viajes/[id]/salud` es el formulario extenso, que sólo se abre con la solicitud **aprobada y el pago registrado**. Antes eran dos formularios alternativos elegidos por historial. Ver `docs/FLUJO_INSCRIPCION.md`
- Panel de admin funcionando en `/admin` (protegido por `profiles.is_admin`): dashboard, CRUD de viajes, revisión de solicitudes (aprobar/rechazar/expirar). Un admin no puede aprobar/rechazar su propia solicitud (guard en `reviewApplication` + oculto en la UI)
- **Assets de diseño de Julia recibidos (2026-07-30)**: ver `docs/DESIGN_ASSETS.md` (mapeo de la carpeta a las rutas) y `docs/RECORRIDO.md` (el recorrido del negocio + las 8 primitivas visuales del sistema). La carpeta original está en `~/Descargas/frontend_eagle`, **fuera del repo**
- `/nosotros` **implementado** con el mockup de Julia y copy real de la clienta (hero + propósito + metodología + Nuestra Visión)
- `/viajes` **implementada sobre el mockup de Julia**: hero P1 (`hero-viajes.webp`) + grilla de `TripCard` (P4, la misma de la home) + banda de llamado P6 al pie. El CTA "Aplicar para un viaje" **ancla al listado** (`#proximos`), no linkea a un form: aplicar es siempre a *un* viaje concreto
- `/contenidos` es el **hub de contenidos real** (2026-08-18): hero P1 + filtro por categoría + grilla de artículos de la tabla `articles`, con detalle en `/contenidos/[slug]`. Los carga la clienta desde `/admin/contenidos` (ver `docs/CONTENIDOS.md`). Reemplazó a la sección mock que se había mudado de la home
- **Home parcialmente rediseñada**: hero sobre `PageHero` con el banner de Julia, carrusel "Portales de transformación" (`PortalsSection`) y **dos bloques de viajes separados por tipo** — "Próximos Retiros" y "Próximas Ceremonias", los dos `TripsSection` con `trips` real (antes era una sola sección que los mezclaba, y antes de eso dos tarjetas hardcodeadas con viajes inexistentes). Cada bloque se omite entero si no hay viajes publicados de ese tipo. Consultar Supabase desde la home la volvió dinámica (`ƒ`), ya no es prerender estático. Siguen mock `AboutSection`, `EbookSection` y `TestimonialsSection` (`ContentSection` se borró al construir `/contenidos` de verdad)
- `pnpm build` (producción) verificado sin errores — listo para deployar en cuanto a código
- `app/api/keep-alive/route.ts` + `vercel.json` (cron diario 12:00 UTC) armados para que Supabase free tier no pause el proyecto por inactividad. Protegido con `CRON_SECRET`
- **Proyecto deployado en Vercel**: `cosmic-eagle` (org `ethoslogs-projects`), URL de producción `https://cosmic-eagle.vercel.app`. Env vars `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `CRON_SECRET` cargadas en Development/Preview/Production. **Repo de GitHub conectado al proyecto de Vercel** (vía GitHub App, no webhook clásico) — cada push a `main` deploya solo a producción, no hace falta correr `vercel --prod` a mano
- **Newsletter "Sintoniza"**: el input del footer ya guarda. Tabla `newsletter_subscribers` (RLS: insert público para `anon`, select solo admin), server action `subscribeNewsletter`, y los correos se leen en `/admin/suscriptores` (tabla + botón de copiar al portapapeles). Es la **única tabla que escribe `anon`**: el insert está acotado por grant a la columna `email` y el formato lo valida un CHECK. Un mail repetido responde "listo" igual (no revela quién está suscripto). **No hay rate limit** — si aparece spam, el paso siguiente es un captcha o un límite por IP, no tocar la policy. El advisor `lint 0024` (`WITH CHECK (true)`) queda en WARN a propósito: cualquiera puede suscribirse, esa es la función
- Cuenta de prueba admin: ver `~/Escritorio/account/cosmic-eagle-acces.txt` (fuera del repo)

**Ya se puede escribir código que asuma conexión a Supabase** — el schema existe y está en uso. Antes de tocar RLS/funciones, revisar el checklist de seguridad del skill `supabase`.

## Stack

| Capa | Tech | Notas |
|---|---|---|
| Framework | Next.js 16 (App Router) | Turbopack |
| UI | React 19 + Tailwind CSS v4 | `@theme` tokens en globals.css |
| Animaciones | Framer Motion 12 | scroll reveal, drawer |
| Estado | Zustand 5 | solo UI (drawer), sin persist |
| Iconos | Lucide React | — |
| Fuentes | EB Garamond (headings), Montserrat (body) | next/font/google |
| Package | pnpm | — |
| Lint | ESLint 9 flat config | — |
| TypeScript | strict | — |
| Backend | Supabase (Postgres + Auth + Storage) | `@supabase/ssr`, RLS en todas las tablas y en `storage.objects`, ver `supabase/migrations/` |
| Deploy | Vercel | proyecto `cosmic-eagle`, repo conectado — auto-deploy en cada push a `main` |

## Estructura

```
src/
├── app/
│   ├── page.tsx                     # Home (7 secciones, 4 rediseñadas)
│   ├── layout.tsx                    # Root layout (fuentes, metadata)
│   ├── globals.css                   # Design system (colores, glass, scrollbar)
│   ├── not-found.tsx                 # 404 custom
│   ├── nosotros/page.tsx             # implementado (mockup de Julia + copy real)
│   ├── contenidos/
│   │   ├── page.tsx                  # hub: hero + filtro por categoria + grilla de articles
│   │   └── [slug]/page.tsx           # detalle publico del articulo
│   ├── faqs/page.tsx                 # preguntas frecuentes (tabla `faqs`, vacia hasta que carguen el texto)
│   ├── api/keep-alive/route.ts       # ping a `trips`, cron diario via vercel.json
│   ├── viajes/
│   │   ├── page.tsx                  # P1 + grilla P4 + P6, conectado a `trips` real
│   │   └── [id]/
│   │       ├── page.tsx              # detalle PUBLICO del viaje (sin login)
│   │       ├── solicitar/            # ETAPA 1 + pantalla de estado del postulante
│   │       │   ├── page.tsx          # filtro corto, o en que paso quedo la solicitud
│   │       │   ├── ScreeningForm.tsx     # "use client"
│   │       │   └── actions.ts            # submitApplication
│   │       └── salud/                # ETAPA 2, solo aprobada + pagada
│   │           ├── page.tsx          # gate; cualquier otro estado vuelve a solicitar/
│   │           ├── HealthForm.tsx        # "use client"
│   │           └── actions.ts            # submitHealthForm
│   ├── cuenta/
│   │   ├── page.tsx                  # login/registro (?modo=registro) + panel de viajero
│   │   ├── LoginForm.tsx             # "use client", soporta ?next=, ojito password
│   │   ├── SignupForm.tsx            # "use client", ojito password
│   │   ├── MisSolicitudes.tsx        # viajes aprobados + tabla de solicitudes propias
│   │   ├── AvatarUpload.tsx          # "use client", sube foto a bucket `avatars`
│   │   └── actions.ts                # login/signup/logout/updateAvatar
│   └── admin/                        # protegido por profiles.is_admin
│       ├── layout.tsx                # guard + AdminNav
│       ├── page.tsx                  # dashboard (stats + actividad reciente)
│       ├── retiros/                  # listado de trips type=retiro (usa viajes/TripsList)
│       ├── ceremonias/               # listado de trips type=ceremonia (idem)
│       ├── viajes/                   # CRUD de trips (form + actions). page.tsx redirige a /admin/retiros
│       ├── contenidos/               # CRUD de articles (form + actions), portada a site-assets
│       ├── faqs/                     # CRUD de faqs (tres bloques: general / sesiones / viajes)
│       ├── suscriptores/             # lista del newsletter (solo lectura + copiar)
│       └── solicitudes/              # revision + registro del pago a mano
│           ├── page.tsx              # listado unico (ya no hay dos tablas)
│           ├── [id]/page.tsx         # filtro + formulario de salud si ya llego
│           ├── ReviewButtons.tsx     # aprobar/rechazar/expirar (bloquea auto-revision)
│           ├── PaymentControls.tsx   # marcar pagado / sin cargo / sin pagar
│           └── actions.ts            # reviewApplication / markPayment
├── components/
│   ├── Header.tsx             # "use client" — nav desktop + drawer mobile
│   ├── PortalsSection.tsx     # "use client" — carrusel P8 de la home
│   ├── HeroSection.tsx
│   ├── AboutSection.tsx
│   ├── TripsSection.tsx       # viajes de la home, uno por `type` (retiros / ceremonias)
│   ├── ContentSection.tsx
│   ├── EbookSection.tsx
│   ├── TestimonialsSection.tsx
│   ├── Footer.tsx             # 4 columnas segun mockup (links sin ruta van apagados)
│   ├── NewsletterForm.tsx     # "use client" — alta al newsletter (useActionState)
│   ├── newsletter-actions.ts  # "use server" — subscribeNewsletter
│   ├── BackToTop.tsx          # "use client" — FAB scroll
│   └── ui/                    # primitivas del sistema visual de Julia
│       ├── PageHero.tsx           # P1 — hero de pagina
│       ├── DocumentCard.tsx       # P2 — card documento (golden glass)
│       ├── FeatureBlock.tsx       # P3 — par asimetrico texto/imagen
│       ├── TripCard.tsx           # P4 — tarjeta de viaje con portada
│       ├── ClosingSection.tsx     # P5 — cierre centrado + FourPointStar
│       ├── CallBand.tsx           # P6 — banda de llamado (imagen + titulo + 1 CTA)
│       ├── Reveal.tsx             # "use client" — scroll reveal aislado
│       └── CtaLink.tsx            # boton solido / ghost
└── lib/
    ├── constants.ts           # Mock data (solo home), imagenes, nav links, footer
    ├── format.ts              # formatDateRangeCompact (parsea `date` en UTC)
    ├── store.ts               # Zustand (drawerOpen)
    └── supabase/
        ├── client.ts           # browser client
        ├── server.ts           # server client (cookies)
        ├── proxy.ts            # helper de refresco de sesion
        └── types.ts            # tipos generados (Database)
proxy.ts                        # Next 16 middleware, en la raiz
vercel.json                     # cron diario -> /api/keep-alive
supabase/
├── migrations/                 # historial de schema, aplicado via MCP
└── seed.sql                    # datos de ejemplo para `supabase db reset`
public/
├── logo.png                    # logo oficial de la disenadora (914x267, alpha recortado)
└── img/                        # assets de Julia convertidos a WebP (11.4 MB -> 267 KB)
docs/
├── CONTENIDOS.md               # Articulos editables: /admin/contenidos -> /contenidos
├── FAQS.md                     # /faqs editable + el texto de Sofia que se perdio
├── EMAIL.md                    # Resend: mails que dispara la app (NO los de auth)
├── AUTH_EMAIL.md               # Mails de Supabase Auth (reset de clave)
├── consulta-sofia-acceso.txt   # Consulta pendiente sobre el "codigo de acceso"
├── CONTEXT.md                  # Requerimientos del cliente + decisiones de alcance
├── RECORRIDO.md                # El recorrido del negocio + las 8 primitivas visuales
├── DESIGN_ASSETS.md            # Carpeta de assets de Julia mapeada a las rutas
├── CONTENT_MAP.md              # Secciones propuestas por Sofia mapeadas a las rutas
├── FORMULARIOS.md              # Google Forms originales de Estela + paridad con la app
├── ARCHITECTURE.md             # Stack y estructura planeada
├── DATA_MODEL.md               # Tablas de Supabase (implementadas)
└── ROLES.md                    # Admin, Solicitante, Viajero
```

## Design system

**"Aetheric Mysticism"** (confirmado por la diseñadora, aplicado 2026-07-30). Reemplaza al "Modern Mystical" anterior (dark void #03050F / gold #E5C278 / cyan #5DE6FF). Base cálida #131410, atmósfera azul "Midnight Celestial", oro champagne, glassmorphism.

- Todos los tokens en `@theme` dentro de `globals.css`, con los nombres de rol de Material
- **Ojo con el rol del oro**: en el set confirmado `primary` es `#fff6eb` (blanco cálido), NO el oro. El oro son `primary-fixed-dim` (`#e3c37d` — headings, bordes, íconos, acentos) y `primary-container` (`#f9d78f` — CTA sólido, con `text-on-primary`). Los componentes ya usan esos tokens; no volver a mapear `text-primary` a "dorado"
- El fondo **nunca es plano**: degradé vertical de documento completo (azul celeste `#0a2a52` arriba → negro `#05060a` en el pie) en `body`, más un campo de estrellas fijo de 5 capas en `body::before`. **Ojo**: `html` lleva `background-color` a propósito, para cortar la propagación del fondo de `body` al canvas — sin eso el degradé se dimensiona contra el viewport y el remate oscuro del pie no se ve nunca
- **Primitivas del sistema** en `src/components/ui/`: `PageHero` (P1), `DocumentCard` (P2), `FeatureBlock` (P3, par asimétrico texto/imagen), `TripCard` (P4), `ClosingSection` + `FourPointStar` (P5), `CallBand` (P6), más `CtaLink` y `Reveal`. Salen del mockup de Julia y son con las que se componen las páginas narrativas — antes de escribir una sección nueva, revisar si ya existe la primitiva (catálogo completo de las 8 en `docs/RECORRIDO.md` §4). Falta construir P7 (header con dividers, lo pide `TestimonialsSection`) y P8 vive todavía dentro de `PortalsSection`
- `Reveal` existe para que una sección con scroll reveal pueda seguir siendo Server Component: envuelve los hijos en el `motion.div` y deja el `"use client"` acotado al wrapper. Es lo que permitió que `TripsSection` consulte Supabase
- Fuentes: **Domine** (display/headings) + **Literata** (body), via `next/font/google`
- Escala tipográfica como tokens `--text-*`: `text-display-lg`, `text-headline-lg/md`, `text-body-lg/md`, `text-label-sm` (labels en mayúscula con tracking)
- Radios ajustados a la guía (4–8px para contenedores): `rounded-2xl` ahora es 8px, no 16px
- Layout: `max-w-narrative` (1200px), `px-gutter` (24px), `px-margin-mobile`/`px-margin-desktop` (20/64px), `py-section` (120px). **No** se cambió el `--spacing` base de Tailwind a 8px porque duplicaría cada `p-4` existente
- Utilidades custom: `glass-card` (golden glass: `#b3964b` al 10% + blur 20px + borde dorado), `glint-edge` (borde con degradé dorado, **opt-in** porque agrega `position: relative`), `aura-gold`/`aura-blue` (blobs locales), `text-shadow-glow`, `animate-float`
- Pendiente del spec, a la espera de assets de la diseñadora: sacred geometry, textura stardust, watermark del águila, inputs de solo borde inferior, dividers con estrella de 4 puntas, tinte azul en imágenes
- Imagenes mock via `lh3.googleusercontent.com` (AIDA), no optimizadas — usan `<img>`, next.config ya tiene el hostname

## Secciones de la home (todas mock)

| Seccion | Componente | Contenido |
|---|---|---|
| Hero | `HeroSection` | Titulo, subtitulo, 2 CTAs |
| About | `AboutSection` | Texto + imagen con glow |
| Retiros | `TripsSection type="retiro"` | Grilla P4 con `trips` reales (no mock) |
| Ceremonias | `TripsSection type="ceremonia"` | Grilla P4 con `trips` reales (no mock) |
| Contenidos | `ContentSection` | 3 cards con offset vertical |
| E-Book | `EbookSection` | Maqueta 3D libro + features |
| Testimonios | `TestimonialsSection` | 3 cards con estrellas |

## Convenciones del proyecto

- Server Components por defecto, `"use client"` solo cuando hay interactividad o Framer Motion
- Sin CSS-in-JS, solo Tailwind
- `@/*` alias apunta a `./src/*`
- Sin testing, sin Docker
- Binarios en git: **solo assets fijos de layout** (logo, heros, imágenes de secciones narrativas), siempre convertidos a WebP y redimensionados, en `public/img/`. El contenido editable por la clienta (portadas de viajes, avatares) va a Supabase Storage. **A confirmar con Ignacio** — la regla anterior era "sin binarios en git", pero `public/logo.png` ya sentó el precedente
- Nav: horizontal en `md+`, hamburger + drawer solo en mobile
- Footer firma: "i.vavala"

## Lo que sigue

Hecho: proyecto Supabase, `.env.local`, clientes tipados, `proxy.ts`, migraciones, login + registro, redirect admin en login, `/viajes` conectado, detalle público de viaje (`/viajes/[id]`), formulario de solicitud (primerizo/recurrente), panel de admin (dashboard + CRUD viajes + revisión de solicitudes, con bloqueo de auto-aprobación), panel de usuario/viajero (`/cuenta`: tarjeta de perfil con avatar + viajes aprobados + estado de solicitudes), avatar de perfil (bucket `avatars` + upload), navbar personalizado (avatar + nombre), fix del bug de login por email sin confirmar, keep-alive (`app/api/keep-alive` + `vercel.json`, cron diario), build de producción verificado, **proyecto deployado en Vercel con auto-deploy conectado a GitHub** (`cosmic-eagle`, env vars cargadas).

**Arquitectura de contenido definida (2026-07-30)**: ver `docs/CONTENT_MAP.md` — mapeo de las 6 secciones que propuso Sofía sobre las rutas existentes. Resumen: ceremonias y retiros son ambos `trips` (con campo `type`), `/contenidos` es un hub de categorías (Biblioteca + Ciencia Almática + Testimonios), y la única ruta nueva a construir es `/preparacion`. Todo lo demás es contenido que hay que pedirle a la clienta.

**Formularios originales relevados (2026-07-30)**: ver `docs/FORMULARIOS.md`. Los forms de Google de Estela son 3 × 2 idiomas (salud primeriza, "Viajer@s"/recurrente, consentimiento) — "Travelers" es el inglés de Viajer@s, **no** un formulario de facilitadores. `FirstTimeForm`/`ReturningForm` coinciden 1:1 con los reales.

Pendiente, en orden sugerido:

1. **Consentimiento informado** — tabla `consents` ya existe en el schema pero no hay UI para completarlo. Los textos legales (5 bloques + 4 confirmaciones + firma) son de la clienta — **no están en el repo**, no inventar contenido (ver "No hacer"). Ojo: en el flujo real el consentimiento es un paso *posterior* a la solicitud, no parte del mismo form.
2. Comunicación admin → usuario (unidireccional, ver `docs/ROLES.md`).
3. **i18n ES/EN** — decidido: no traducir a mano string por string. Escribir todo en `es.json`, generar `en.json` una vez (o cuando cambien los textos) vía script que llama a una API de traducción (DeepL/LLM), revisar a mano los términos específicos (ceremonia, chamánico, etc.), servir estático con `next-intl` — sin llamadas a API en cada request.
4. Chatbot IA.

Decisiones abiertas que bloquean trabajo (detalle en `docs/FORMULARIOS.md`): cómo tratar a los recurrentes que ceremoniaron vía Google Forms (historial cero en Supabase → se les mostraría el form de primera vez), y si los Google Forms se apagan al salir la web o conviven un tiempo.

**Frontend de Julia, orden de trabajo (ver `docs/RECORRIDO.md` §5)**: hecho el chrome global (fondo + navbar + footer), `/nosotros`, `/viajes` completa (P1 + P4 + P6) y, de la home, el hero, el carrusel y Próximos Retiros conectado a `trips` con portada real. De las 8 primitivas solo falta P7.


## 2026-09-28 — FAQs de la home

Llegó `preguntas frecuentes del Home.docx` (ES + EN, copiado a
`docs/entregas/2026-09-28-faqs-home/`): 10 preguntas de presentación y un botón
"Explorar más". Decisiones de Ignacio: van **sólo en la home**, **no editables**
(texto literal en `src/lib/home-faqs.ts`, fuera de la tabla `faqs`) y el botón
**no lleva a ningún lado por ahora** (es un `span` con forma de botón y sin
hover). Se ubican entre Contenidos y la frase de cierre: son las dudas que
quedan después de leer qué es y para qué existe, la última pregunta desemboca
en "Cuando el alma está lista, el camino aparece", y el cierre sigue siendo lo
último (pedido del 23/09). `FaqList` ganó `tone="dark"` para el fondo azul. La
home sigue estática (`○`). El inglés queda en la entrega para cuando haya i18n.

## 2026-09-29 — Traspaso de cuentas

Ignacio les pasó a ellas **Supabase y Resend**. Sale de "Lo que sigue" el
punto 2 salvo una cosa: confirmar que `contacto@cosmiceaglejourney.com`
existe, porque es el `reply_to` de todos los correos. Para lanzar sigue
faltando el DNS (Resend + Vercel), las 5 preguntas de pagos, los corchetes de
los legales y una inscripción de prueba de punta a punta.

## 2026-09-29 — Sprint de conexión del dominio

Sofía pidió cerrar la semana con el sitio conectado y las primeras pruebas:
fecha final **jueves 01/10**, sesión con ella el **miércoles 30/09 a las
11:00** para entrar a Hostinger. Gantt para mostrarle en
`~/Escritorio/cosmic-eagle-gantt-conexion.{html,pdf}` (fuera del repo).

DNS verificado hoy: los NS siguen en **Cloudflare**, así que los registros se
cargan ahí, no en la zona de Hostinger (que los acepta y no hacen nada). Se
corrigió `docs/entregas/2026-09-23-dns-cutover/registros-dns.txt`: el A de `@`
se **edita** (dos A reparten el tráfico con el sitio viejo) y el CNAME de `www`
se **reemplaza**. Todo en nube gris. Se sumó un plan B (pasar los NS a
Hostinger) con el inventario de la zona actual, incluido el DKIM de Google.

El sitio viejo es una sola página: no hacen falta redirects. Después del corte
faltan en producción `NEXT_PUBLIC_SITE_URL` y `RESEND_FROM`, y la Site URL y
las redirect URLs de Supabase Auth.

## 2026-09-29 — Etapa 2 del inglés mergeada

`i18n/etapa-2` entró a `main` (`c739084`) con verificación liviana, a pedido
de Ignacio para mostrar el avance: build con las páginas estáticas intactas,
`e2e:lectura` 40/40, y el texto en castellano idéntico a producción en seis
páginas. Quedaron sin hacer el test propio del inglés, la lista de lo que
sigue en castellano en `/en`, las capturas y el handoff de la etapa. Se
borró la rama `i18n/etapa-2`; `spike/i18n` sigue (ya está entera en `main`, se puede borrar).

## 2026-09-29 — Testimonios de "Nuestros Sanadores", en dos idiomas

Sofía mandó por WhatsApp los testimonios de los healers: cinco relatos
(Amando Veracruz, Elvira, Irene, Margarita, Vicky) de 3.000 a 6.300
caracteres, en castellano e inglés. La carpeta de Drive se llamaba
"TESTIMONIOS VIAJER@S" por error. Copia en
`docs/entregas/2026-09-29-testimonios-sanadores/`.

- **Dónde:** desde la cartelera única del 23/09, `/viajes` tiene una sola
  banda, que mostraba el juego de "viajes" (el mismo de la home, repetido).
  Ahora muestra el de `sesiones`, titulada "Nuestros Sanadores" / "Our
  Healers". El juego de "viajes" sigue en la base sin mostrarse.
- **Cómo:** la tarjeta sigue con `quote` (tope 250) y suma "Leer testimonio
  completo", que abre `body` en un `<dialog>` nativo. Las citas son frases
  literales de cada relato; las de Elvira y Margarita se cambiaron por otras
  más cortas porque a 360px el `line-clamp-6` las cortaba. Sofía puede
  cambiarlas desde el panel.
- **Inglés:** migración `20260930030000_testimonials_i18n_body` con
  `quote_en`, `author_location_en`, `body`, `body_en` (nulables, **dentro de
  los grants de columna**). Es el primer contenido de la base con inglés, un
  adelanto de la etapa 3 con el patrón de `docs/I18N.md` §6: sin `quote_en`
  el testimonio entero cae al castellano con `lang="es"`.
- Se borraron los cuatro Lorem ipsum. El relato de Margarita trae una pregunta
  de entrevista en el medio; quedó como vino.

## 2026-09-30 — Etapa 3 del inglés: casillas EN en el panel

Pregunta de Ignacio: ¿el panel permite cargar cada frase en los dos idiomas?
No: sólo `testimonials` (29/09). Ahora sí, con el patrón de `docs/I18N.md` §6
(columna `_en` nulable, vacía = cae al castellano):

- Migración `20260930140000_content_i18n_en_columns`: `_en` en `trips` (título,
  descripción, tipo de lugar, qué incluye, condiciones, llegadas, qué llevar),
  `articles` (título, bajada, texto), `faqs` (pregunta, respuesta),
  `legal_documents` (título, texto) y `payment_methods` (nombre, a quién,
  instrucciones). Grants de columna en `articles`, `faqs` y `legal_documents`
  (la trampa del revoke); `articles_public` suma `title_en`/`excerpt_en` al final.
- `site_content` sin migración: el inglés de un slot de texto es la fila
  `<key>.en`. `/admin/multimedia` muestra una casilla "English" debajo de cada
  texto; vaciarla la borra. **Sin `upsert`**: el grant sólo deja actualizar
  `value` y el ON CONFLICT reescribe la key.
- El programa de un viaje: `activity_en` dentro de cada item del jsonb, con una
  segunda línea por actividad en el editor.
- Lectura: `src/lib/localized.ts` (`localized`, `localizeRow`). `localizeRow`
  **descarta las `_en`** después de elegir: sin eso el idioma que no se muestra
  viajaba en el payload de los Client Components (`TripCarousel`).
- FAQs y legales caen **enteros** al castellano si falta una mitad (pregunta sin
  respuesta, título sin cuerpo): mismo criterio que los testimonios.
- Los correos siguen en castellano (etapa 6), incluidos los medios de pago del
  correo de aprobación.

Verificado: build con ●/ƒ igual que antes; datos de prueba en las 6 fuentes y
curl a `/en/*` y `/*` (inglés sólo en `/en`, castellano intacto, FAQ a medias
cae al castellano); escrituras como admin `authenticated` en una transacción
revertida. Los datos de prueba se borraron. **No se corrió `e2e:lectura`.**

## 2026-09-30 — El dominio conectado: sitio, correo y Resend

El Cloudflare que tenía el DNS era de un tercero y nadie tenía la cuenta. El
registrador es **Hostgator** (no Hostinger, como decían notas anteriores), y
desde ahí se pasó el dominio a su zona ("Sin alojamiento, apenas Zona de DNS").
Mudar el registrador a Vercel se descartó: tarda días y el dominio quedaría en
la cuenta de Ignacio.

- **La trampa:** Hostgator cambia los NS en el acto y crea la zona con **su** MX
  y su A. Propagó en minutos y el correo de Google Workspace de ellas estuvo
  apuntando al servidor de Hostgator unos 10 minutos, hasta aplicar el preset
  "Gmail" del panel. El inventario de la zona vieja se había sacado antes con
  `dig`, y con eso se recrearon `google-site-verification` y `google._domainkey`.
- Sitio: A `@` → `76.76.21.21`, CNAME `www` → `cname.vercel-dns.com`. Vercel no
  emitió el certificado solo (la skill `vercel-dominio-cert-sin-emitir`, tercera
  vez): `vercel certs issue cosmiceaglejourney.com www.cosmiceaglejourney.com`.
- Resend: los 4 registros (DKIM, `send`, `rsend`, `_dmarc`) → **verified**. Es el
  apex, no el `envios.` que decía `docs/EMAIL.md`.
- Vercel (Production): `RESEND_API_KEY` nueva de la cuenta de ellas,
  `RESEND_FROM=Cosmic Eagle <hola@cosmiceaglejourney.com>`,
  `NEXT_PUBLIC_SITE_URL=https://cosmiceaglejourney.com`, redeploy.
- Supabase Auth: Site URL y redirect URLs (apex y `www`) en el dominio.
- Prueba: mail por Resend a Ignacio → *delivered*, llegó a la bandeja.

Pendiente: SMTP de Supabase por Resend, rotar la key (acceso completo y pegada
en el chat), confirmar `contacto@`, prueba de registro, `www` → apex.

## 2026-09-30 — Pantalla "en construcción" en el dominio propio

El dominio ya responde pero las pruebas no pasaron: con `MAINTENANCE_MODE=on`
(Vercel, Production) lo público de `cosmiceaglejourney.com` y `www` muestra
`/mantenimiento` — logo animado + "Evolucionando hacia nuestra mejor versión"
sobre el degradé azul recto. `cosmic-eagle.vercel.app` sigue entero para probar;
`/admin`, `/api` y `/auth` pasan siempre. `?preview=<MAINTENANCE_BYPASS>` deja
una cookie de 30 días para ver el sitio en el dominio (hace falta para los links
de los correos). Apagarlo: borrar `MAINTENANCE_MODE` y redeployar.

- El `LOGO ANIMADO.mov` es QuickTime Animation **ARGB**: ya trae transparencia,
  el negro es el reproductor. Se recortó al logo y se pasó a **WebP animado con
  alfa** (`public/img/logo-animado.webp`, 1,7 MB): anda en Safari y arranca sin
  políticas de autoplay, cosa que un WebM con alfa no garantiza. El original
  quedó en `cosmic-eagle-material/entregas/2026-09-30-logo-animado/` (25 MB, fuera
  del repo).
- `/mantenimiento` vive en `(sistema)` y entra en `SIN_IDIOMA` del proxy: si no,
  next-intl lo reescribe a `/es/mantenimiento` y da 404.

Verificado con `next start` + header `Host`: dominio y `www` → pantalla, `/admin`
y `/api` pasan, token → 307 con cookie, cookie buena → sitio, cookie mala →
pantalla, `vercel.app` → sitio. Capturas a 390 y 1440 sin scroll horizontal.

## 2026-09-30 — Recuperar contraseña: SMTP de Resend y plantilla

En el dashboard de Supabase: SMTP propio (`smtp.resend.com:465`, usuario
`resend`, una API key de *Sending access* sólo para esto, remitente
`hola@cosmiceaglejourney.com`) y la plantilla **Reset Password** en castellano
con `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery` (no el
`ConfirmationURL` por defecto, que falla si el mail se abre en otro
dispositivo). Redirect URLs: el dominio, `www` y `cosmic-eagle.vercel.app`.

Probado por Ignacio: el mail llega y el link abre `/cuenta/nueva-clave`.
Observó que el link **deja la sesión abierta sin poner contraseña**: es el
flujo estándar (tener el link = tener el mail) y se decidió no cambiarlo. La
alternativa, si algún día se quiere, es que `/auth/confirm` guarde el
`token_hash` en una cookie httpOnly y el `verifyOtp` corra recién al guardar la
contraseña.

Mientras esté `MAINTENANCE_MODE`, el link lleva al dominio (`NEXT_PUBLIC_SITE_URL`)
y `/cuenta/nueva-clave` queda detrás de la pantalla: hace falta el `?preview=`.

## 2026-10-01 — Relato de la home en mobile, sin "Volver arriba", fondo nuevo en /nosotros

Tres pedidos de Ignacio:

- **"En mobile los tres párrafos del relato aparecen fijos"**. No era el ancho:
  a 390x844 sin preferencias el tercero ya entraba después de los dos fijos. Era
  **`prefers-reduced-motion`**: muchos teléfonos traen "quitar animaciones"
  prendido y `ScrollStory` cae en su rama plana, que mostraba los tres de una.
  Ahí el tercero ahora entra con un fundido **sólo de opacidad** (`whileInView`,
  80% visible), sin desplazamiento. Lección: cuando algo "sólo pasa en el
  teléfono", medir también con `reducedMotion: "reduce"`.
- **Fuera el botón flotante "Volver arriba"** (`BackToTop`), en todas las
  páginas y los dos anchos. Se borró el componente y su clave de mensajes. El
  `pb-[88px]` de "Nuestro enfoque" que le hacía lugar se dejó como está.
- **Banner de la figura acostada de /nosotros: otra foto en mobile.**
  `MediaStatement` suma `imageMobile` (con `imagePositionMobile` encuadrando
  ésa); la foto es un fijo de layout, `public/img/nosotros-video-mobile.webp`,
  original en `docs/entregas/2026-10-01-fondo-nosotros-mobile/`. Encuadre al 78%
  comparado contra 65 y 90. Si la clienta cambia el slot, el teléfono sigue
  mostrando esta. Escritorio no cambia.

## 2026-10-01 — Traducción inicial al inglés del contenido de la base

La clienta no quiere cargar el inglés a mano. Se tradujo de una vez todo lo que
había (traducción de Claude) en dos migraciones aplicadas por MCP:
`20261001120000_content_i18n_en_initial` (multimedia, experiencias con su
programa, medios de pago y las 29 FAQs) y `20261001120100_articles_i18n_en_initial`
(los 8 artículos).

- **Nunca pisa**: cada valor es `coalesce(nullif(x_en, ''), ...)` y los slots van
  con `on conflict do nothing`. Se puede volver a correr sin tocar lo corregido.
- Se busca por el texto en castellano, no por id (títulos y FAQs repetidos).
- **Multimedia**: también los slots que nunca se editaron (su castellano sale del
  `fallback` del repo); sin fila `.en` salían en castellano en /en.
- **Medios de pago**: el inglés se arma con `replace()` de las etiquetas sobre el
  texto de la base, para no copiar IBAN, RUT y cuentas al repo.
- **Legales afuera** a propósito: corchetes sin definir y datos de salud. En /en
  siguen en castellano hasta que alguien los revise.
- Términos fijados contra `messages/en.json`: Cosmic Session, Cosmic Journey,
  retreat, application, health form.

Trampa de la verificación: `.next/cache/fetch-cache` **sobrevive al `pnpm
build`** y servía un `home.frase.left.en` de una prueba vieja ("ZZTEST"). Hubo
que borrarlo para ver la base real.

Falta: que Sofía lea el inglés (sobre todo FAQs de salud y dosis) y la parte 2,
traducir solo al guardar en el panel.

## 2026-10-02 — Preguntas de la home en inglés, relato fijo en mobile y auditoría del /en

- **Preguntas de la home en inglés** (`10ec969`): estaban fijas en
  `src/lib/home-faqs.ts` y la traducción de la base no las alcanzó. Van literal
  de la entrega del 28/09 (`HOME_FAQS_EN`, mismo `.docx`); el botón en inglés
  pasa a "Explore further →", como dice la entrega.
- **Auditoría del /en** contra producción: el sitio público está completo. Falta
  lo de siempre: los legales (afuera a propósito) y la **etapa 4**, el embudo
  (`solicitar/`, `salud/`, `consentimiento/`, sin `getTranslations`) y los
  correos. Los 22 testimonios sin inglés son de los juegos `home` y `viajes`,
  que hoy no se muestran en ninguna página.
- Otra vez la caché del `next dev` local mostró frases de `site_content` en
  castellano que en producción ya salían en inglés: comparar contra producción
  antes de dar algo por faltante.
- **Relato de la home: en mobile los tres párrafos arrancan fijos** (`c94b396`,
  pedido de la organización; da vuelta el del 01/10). Va con `max-md:opacity-100!`
  sobre el `opacity` inline de Framer, no con `matchMedia`: el HTML del servidor
  ya sale encendido y no parpadea. La subida de 22px pasa a los tres, porque sin
  ella el tercero quedaba pegado al segundo al llegar. Escritorio no cambia.

## 2026-10-03 — Correcciones de la organización: revisión en móvil

Entrega en `docs/entregas/2026-10-03-correcciones-mobile/` (docx + 6 capturas).
Decisiones de Ignacio sobre las 4 preguntas del docx: perfil **opción A** (sin
ficha médica), menú de Contenidos **desplegable**, "Sesiones y Retiros" con
etiquetas SESIÓN/RETIRO, y las cuatro palabras de /nosotros juntas y sin
símbolos.

- **/viajes**: entrada corta (título + párrafo + cartelera), sin hero ni imagen
  detrás del párrafo. Filtros mostraban `VIAJES.FILTER.CEREMONIA`: el código
  usaba el valor del enum como clave de mensaje (`FILTER_KEY`). Botón
  `CtaLink tone="goldSolid"` (excepción pedida a "no hay botones rellenos").
  Fecha y etiquetas de tarjeta en Montserrat (los números de estilo antiguo de
  Goudy se leían más chicos). "Testimonios" a secas; cierre sin cursiva.
- **Renombre**: `retiro` se muestra "Retiro" (era "Viaje") en sitio, panel y
  `trip-type.ts`; navbar y footer dicen "Sesiones y Retiros". Rutas iguales.
- **/calendario** sin hero; `TripCarousel` con bordes rectos y, en mobile,
  tarjetas apiladas (variantes `max-md:`), sin carrusel.
- **Contenidos**: `CategoryMenu` (píldoras en escritorio, desplegable en
  mobile) para la biblioteca y la ficha. Fuera el título y la etiqueta que
  repetían la categoría. Faltaba la clave `Contenidos.library.backToLibrary`
  (se veía el código crudo en producción).
- **/nosotros**: fuera los dos `SymbolRow`, el hint de `StickyStory` (era el
  "Nuestro propósito" dorado encima del párrafo) y todo `text-justify` del
  sitio. `StickyStory` en mobile pasa a alto natural con
  `max-md:opacity-100!` / `transform-none!` (los párrafos quedaban bajo el
  navbar); en escritorio la pantalla fija arranca debajo del navbar.
- **/cuenta**: perfil personal en `profiles` (migración
  `profile_personal_fields`, con su `grant update` por columna).
  `capitalizeName` al registrarse, al guardar y al mostrar.
- **`PhoneInput` estaba roto en mobile** (el `w-full` de `inputClass` le ganaba
  al `w-[6.5rem]`): el número quedaba fuera de pantalla. Ahora el ancho lo pone
  un envoltorio. Afectaba también al filtro corto.
- **Recuperar contraseña**: con `MAINTENANCE_MODE=on`, `getSiteUrl` ignora
  `NEXT_PUBLIC_SITE_URL` y el link vuelve al host que lo pidió. Plantilla del
  mail nueva en `supabase/templates/recovery.html`. Ignacio la pegó en el
  dashboard el mismo día y agregó `https://cosmic-eagle.vercel.app/auth/confirm`
  a las Redirect URLs (sin eso Supabase cae a la Site URL, que está en
  mantenimiento). Falta probar el flujo completo y guardar la clave nueva.

Sin correr e2e (pedido de Ignacio): pueden fallar los que buscan "Nuestros
Sanadores" o "Viajes".

## 2026-10-06 — Preguntas de la home en el oro del manual

Ignacio volvió a pasar el docx del 03/10 (mismo archivo, mismo hash que el de
`docs/entregas/2026-10-03-correcciones-mobile/`) y marcó que las preguntas de
la home seguían en blanco. **El manual no tiene blanco**: la paleta son dos
oros (`#F9D78F`, `#B3964B`) y dos azules (`#0079B3`, `#05125A`), y en todos los
ejemplos sobre azul el texto va en `#F9D78F`. El tono `dark` de `FaqList`
pasa de `primary` + beige `#d0c5b4` a `primary-container` para la pregunta y la
respuesta (las separa el peso), y la intro de la sección, igual. Medido a 390px:
los tres salen en `rgb(249, 215, 143)`.

Queda en `#d0c5b4` el párrafo de "Nuestro propósito" de la home (`page.tsx`
~243), que el pedido no menciona.

## 2026-10-07 — Reunión con Sofía del 06/10: versión mobile

Notas de Ignacio en `docs/entregas/2026-10-06-reunion-sofia-mobile/notas.md`,
con sus dos aclaraciones del 07/10.

**Dos reglas nuevas, para todo el sitio:**

- **El filete toma el color del texto del título.** `TitleRule` suma el tono
  `blue` (`#05125a`) y pasa a usarse bajo todo título azul: Contenidos de la
  home, Propósito y Enfoque de /nosotros, /faqs, el detalle de viaje y las
  legales. Antes era oro oscuro, que sobre el dorado se leía como raya amarilla.
- **Todos los títulos centrados y del mismo tamaño** (`text-h2`). Cae la regla
  del 24/09 que dejaba Contenidos un escalón abajo de Propósito ("no es
  simétrico").

**Home.**

- **El relato pasa a tres momentos** (`ScrollStory`, `300vh` en vez de
  `400vh`): los tres párrafos juntos → el blanco se apaga de una y quedan las
  frases clave en su lugar → los párrafos vuelven juntos y entra el botón. Se
  fueron los párrafos de a uno, el apagado por tramos, el viaje de las palabras
  al centro y el degradé de la lista (con la medición en vivo de offsets que lo
  sostenía). "Párrafo unificado", aclaró Ignacio, es "aparecen juntos, no van
  apareciendo".
- **"PROPÓSITO"** a secas y en mayúscula: el párrafo arranca con "Nuestro
  propósito es...". En mobile sube (el padding se carga abajo) y el cuerpo pasa
  a 18px. **Contenidos copia ese formato**: centrado, mayúscula, `text-h2`,
  filete centrado de ancho fijo y azul.
- Divisorias de las FAQs = el filete fino del sitio (1px con las puntas
  desvanecidas, del color del texto), en las dos variantes de `FaqList`.
- Sin flecha en "Explorar más" y sin punto en "Cuando el alma está lista".

**Navegación**: "Sesiones y Retiros" → "Experiencias" (navbar y footer, también
en inglés). ES/EN más grande y más junto, sólo en el drawer (`large`).

**Login**: el título dice "Bienvenido". **El mail se perdía con la contraseña
mal** porque React 19 vacía el formulario después de cada action, también con
error: ahora el mail va controlado (medido: queda el mail, se vacía la clave).
Después de entrar el viajero va a `/` y no a `/cuenta`; el admin sigue a
`/admin` y un `next` se respeta. El registro no cambió.

**/nosotros.**

- "Nuestro rol no es definir..." deja su franja dorada y va **sobre la imagen
  que seguía**, sin punto final. Esa imagen iba sin texto (el toggle
  `nosotros.proposito.overlay` estaba en `false`): la frase va fija, y
  `nosotros.frase` y su toggle salen del panel (las filas quedan en la base).
- "Nuestro enfoque" ocupa una pantalla también en mobile
  (`100svh - navbar`), con "liberar estructuras", "expandir sus capacidades" y
  "capas más profundas de conocimiento" en negrita.
- Propósito, Enfoque y "Estela, founder" centrados y en `text-h2`.
- El cierre "Un viaje hacia el Humano de Luz" pierde la mayúscula y la negrita:
  va como las otras frases sobre imagen (`text-h2`, oro, recta). Los botones
  dicen "Experiencias" y "Contenidos".

Verificado con capturas a 390x844 y 1440x900 contra `next start`.

Quedó afuera: el Propósito de /nosotros sigue titulado "Nuestro propósito"
aunque el párrafo arranca igual (el pedido fue sobre la home).

**Corrección del mismo día.** El tercer momento del relato no era que los
párrafos volvieran: son **las palabras clave que se reúnen en el centro**,
unificadas en un bloque. Se recuperó el viaje (medición en vivo de offsets y
relevo de 0,04), en el oro plano y sin el degradé de tres colores; el blanco se
sigue apagando de una. Sección a `350vh`. Y el Propósito de /nosotros pasa a
"PROPÓSITO", como en la home. Subido sin probar, a pedido de Ignacio: lo revisa
él en producción.

## 2026-10-08 — Pedidos de la organización: calendario, tarjetas, títulos y la bienvenida

- **/calendario se fue** (página, desplegable, slots, tests) y redirige a
  `/viajes`. Con ella se borró `TripCarousel`, que sólo usaba esa página.
- **La tarjeta de la cartelera ya no muestra la fecha**: la organización la
  escribe en el nombre ("Sábado 7 de Noviembre 2026"). `start_date` se sigue
  cargando y usando. "Ver experiencia" va centrado.
- Hero de /contenidos con filete y el bloque más arriba (`titleRule`,
  `raised` de `PageHero`); la banda de testimonios de /viajes con título
  dorado `text-h2`, filete y letra más grande (medido: nada se corta).
- Detalle de una experiencia: "Postularme" pasa al `goldSolid` a su ancho (en
  mobile era una barra que se salía de la pantalla) y el lugar va con la letra
  del título (`subtitleStyle="display"`).
- **Audio en los artículos** (`articles.audio_url`): el guion del video de
  bienvenida llegó con su locución (`docs/entregas/2026-10-08-guion-video-bienvenida/`,
  el audio en `cosmic-eagle-material/`). El panel sube el archivo **desde el
  browser** directo a `site-assets` para no chocar con el tope de ~4,5MB de
  Vercel; el server action sólo acepta URLs de nuestro bucket. La URL se lee de
  `articles` (gateada por nivel), no de `articles_public`. El bucket necesitó
  los tipos de audio. Cargado como **borrador**, nivel `miembros`, categoría
  Preparación, con título provisorio "Bienvenido a Cosmic Eagle Journey".
- **"Sofía no veía cosas en Contenidos"**: por permisos no puede ser. Tiene
  dos habilitaciones `programa` vigentes y los 8 artículos publicados son
  `publico`. Lo más probable son las dos categorías vacías (Salud & Bienestar
  y Testimonios), que dicen "Todavía no hay contenidos". Sin confirmar con ella.
- **Compartir un contenido por link**: botón en `/admin/contenidos` que genera
  `/compartido/<token>` y lo copia. Quien lo abre lee el contenido entero sin
  cuenta, aunque sea `programa` o borrador. El token vive en `article_shares`
  (sólo admin), no en `articles`, que lee `anon`; la página lee por la función
  `shared_article(token)` (`security definer`, devuelve sólo lo que se
  muestra). Página dinámica y `noindex`. Probado en local con un link real
  (200, audio, `noindex`; token falso 404). **Queda un link de prueba del
  borrador de bienvenida en producción** (el `DELETE` por MCP se trabó):
  quitarlo con "Dejar de compartir".
- **Regla: entre secciones, corte recto, nunca degradé.** El hero de /faqs y el
  del detalle de una experiencia se fundían en la crema (`fadeTo`). `PageHero`
  corta recto siempre: se fueron `fadeTo`, la máscara del pie del `banner` y
  `hardEdge` (que era la excepción), más `CREAM_HEX`/`GOLD_HEX`. Las líneas
  finas entre ítems (puntas desvanecidas) NO entran en la regla: confirmado.
- **/contenidos entra por un índice de temas**: cinco tarjetas con foto en
  lugar de la fila de píldoras fija del 23/09. Al tocar una se entra al tema
  (título con filete + sus textos + "← Todos los temas"). El tema vive en
  `?categoria=` con `pushState` y se lee con `useSearchParams`: el "atrás" del
  celular vuelve al índice y los links del navbar siguen cayendo en su tema.
  **La tarjeta lleva sólo foto y nombre**: se probaron la cantidad de
  contenidos y un "Próximamente" en los temas vacíos, y la organización pidió
  sacar los dos. Un tema vacío se toca igual y adentro dice que no hay
  contenidos todavía. Las fotos
  son del sitio y quedan editables en `/admin/multimedia`
  (`contenidos.tema.<valor>.image`, recorte 4:5 igual en todas las pantallas).
  La ficha `/contenidos/[slug]` conserva su menú de píldoras (`LibraryNav`).
- **Sin letra blanca en las tarjetas de la cartelera**: la etiqueta del tipo
  (Sesión/Retiro) era blanca sobre dorado y pasa al azul `#05125a`, como el
  botón; la del estado sobre la foto pasa al oro claro `#f9d78f`, como el
  candado de la biblioteca. Medido en el browser: ningún texto blanco en las 7.
- **El copyright del footer pasa a la serif de la marca** (Sorts Mill Goudy,
  14px, versalitas con tracking), como los títulos de las columnas: en
  Montserrat 12px se leía como texto de sistema.
- **/viajes: filete bajo el título "Sesiones y Retiros"**, como el de las demás
  secciones (pedido del 08/10, con captura marcada en mobile). La altura no
  cambió: el 03/10 se quitó la pantalla completa a propósito; si la quieren
  de vuelta, es una decisión aparte.

## 2026-10-12 — /contenidos: el hero a pantalla completa

- El hero de `/contenidos` pasa a `height="full"` (una pantalla visible menos el
  navbar), como la home y `/nosotros`. Pedido de Sofía: que Contenidos siga la
  línea de las otras secciones. Antes usaba `banner` (82%, tope 52rem).
- Medido en Chrome: el hero termina justo en el borde de la pantalla y el
  indicador "Ver la biblioteca" queda visible a 1440×900, 1440×700 y 390×844.
- Se conservan el título dorado, el filete y `raised`.
- **Revisión contra el estándar (13/10):** el filete ya era el de 1px con extremos
  desvanecidos, pero el título del hero estaba en `primary-fixed-dim` (`#e3c37d`)
  y el filete `gold` es `#f9d78f`: no eran el mismo color (regla de Sofía del
  06/10). El título pasa a `primary-container` y a `text-h2` (`PageHero` estrena
  `titleSize="h2"`; por defecto sigue el `display` de siempre). Medido: título y
  filete `rgb(249,215,143)`, 56px en escritorio y 34px en mobile, filete de 1px
  del ancho del título, hero entero a 1440×900, 1440×700 y 390×844.
- **El texto del hero de /contenidos sube sobre las personas (13/10):** `raised`
  pasa de un padding fijo (`pb-24 md:pb-28`) a uno proporcional al alto
  (`pb-[36svh] md:pb-[30svh]`): con el fijo, en pantallas bajas el párrafo caía
  sobre las cabezas de la imagen. Medido: el párrafo termina a 466px (1440×900),
  396px (1440×700), 529px (1920×1080), 430px (390×844) y 384px (390×700), todos
  por encima de las cabezas. `raised` sólo lo usa /contenidos.

## 14/10 — Pedidos de Sofía: contenidos, avatar, KPI, CRM y correos segmentados

Todo en el working tree, **sin commit ni push**. Las migraciones **ya están
aplicadas en la base** (`20261014120000`, `20261014120100`).

- **Orden de los contenidos:** `articles.sort_order` (se rellenó con el orden que
  ya tenía el sitio). Flechas subir/bajar en `/admin/contenidos`
  (`moveArticle` renumera todo de 1 a N: los nuevos entran con 0 y empatan, así
  que no se intercambian dos valores). El listado público y los "otros
  contenidos" ordenan por `sort_order`. `articles_public` ganó la columna al final.
- **Sin fecha en los artículos:** se sacó de la tarjeta, del lector y de la ficha;
  de la tabla del panel también. `published_at` sigue en la base.
- **Testimonios en /contenidos:** nuevo valor `contenidos` en
  `testimonial_placement` (migración propia, por la trampa del enum), banda al pie
  de la biblioteca, se carga desde `/admin/testimonios`. Sin testimonios cargados
  no se muestra. **Es una interpretación del pedido** ("agregar testimonios a la
  sección artículos"); la categoría de artículo `testimonios` ya existía.
- **Artículo de bienvenida publicado** (`bienvenido-a-cosmic-eagle-journey`,
  tenía audio). Sigue con acceso `miembros`: lo ve quien tiene sesión.
- **Avatar = inicial del nombre.** Se sacó `AvatarUpload` y `updateAvatar`;
  `Header`, `/cuenta` y el CRM muestran la letra. `avatar_url` ya no se lee. Las
  policies del bucket `avatars` quedan (inofensivas); si se quiere cerrar la
  escritura directa por API hay que borrarlas.
- **KPI "Experiencias activas"** (viajes + sesiones) y tarjeta "Personas en el CRM"
  en el dashboard.
- **CRM:** el país no se veía porque salía sólo del formulario de salud (etapa 2).
  Ahora `profiles.country` + `profiles.gender` (se piden en el perfil de /cuenta)
  con el país de la última solicitud como respaldo, y `canonicalCountry` unifica
  "chile"/"Chile ". Filtros nuevos: género y viaje. Eliminar personas
  (`deleteContact`: `auth.admin.deleteUser`, borra antes `consents` por el
  `on delete restrict`; no deja borrar admins ni a uno mismo). **Segundo
  consumidor de `createAdminClient`**, documentado en `admin.ts`.
- **Correos segmentados** (`SendEmailPanel`, `sendSegmentedEmail`): el público se
  calcula en el servidor con el mismo `filterContacts` de la tabla; máximo 80 por
  envío, 600 ms entre mails, plantilla `MensajeEquipo`. Sin baja automática: el
  pie pide responder el correo.
- **Informe de comunicaciones** para la integración de WhatsApp:
  `~/Escritorio/informe-comunicaciones-cosmic-eagle.html` (fuera del repo).
- **Corrección (14/10, tarde):** la banda de testimonios al pie de /contenidos
  sobraba: la tarjeta de tema "Testimonios" ya existe (categoría de artículo
  `testimonios`). Se sacó la banda y la opción "Contenidos" del panel (el valor
  del enum queda en la base). Los 5 testimonios largos de Sesiones (Amando
  Veracruz, Elvira, Irene, Margarita, Vicky) se copiaron desde `testimonials.body`
  como artículos publicados y públicos de esa categoría (`testimonio-<nombre>`),
  con su versión en inglés. Son copias: editar uno en un lado no cambia el otro.

## 2026-10-28 — "Envío material": documentos con el formato del cuaderno de Egipto

La organización mandó el **cuaderno de preparación de Egipto** (PDF, 32 páginas,
copiado a `docs/entregas/2026-10-28-texto-egipto/`) como ejemplo de formato y
pidió una sección del panel para generar comunicaciones así, compartirlas por
link y, después, mandarlas a Contenidos y por correo (segmentado por viaje). El
objetivo de fondo que más les interesa es conectar WhatsApp con una IA.

- **Hecho (esta sesión):** la sección `/admin/material` ("Envío material", grupo
  Comunicación) con editor de bloques, vista previa, link compartible
  (`/material/<token>`) y "Guardar como PDF". Migración `materiales` +
  `shared_material()` aplicada. Detalle y trampas en `docs/MATERIAL.md`.
- **Decidido:** una sola plantilla, estricta al PDF; el documento son bloques
  (jsonb), nunca HTML; fotos comprimidas en el browser y subidas directo a
  Storage; el link por token en la misma fila (tabla admin-only).
- **Pendiente, pedido y conversado:** "enviar a contenidos" con categoría (y que
  allá también se vea con este formato), pop-up de envío por correo con casillas
  por viaje (reusa `SendEmailPanel`), y WhatsApp + IA como proyecto aparte.
- **Para consultar a la organización:** si el cuaderno es sólo de Egipto o de
  cada viaje; si el envío va sólo a aprobadas o también a suscriptoras; si hay
  teléfonos y permiso para WhatsApp. El PDF de ejemplo tiene erratas y mezcla
  tuteo con voseo: es texto de ellas, no se tocó.
- **Verificado:** `e2e/material.escritura.spec.ts` pasa de punta a punta;
  captura de escritorio y móvil, y PDF impreso revisados a mano.

### 2026-10-28 (tarde) — Punto cero de las solicitudes

Pedido de la organización: dejar la base sin solicitudes para simular el embudo
completo de nuevo. **Se borraron las solicitudes, no las cuentas** (las 6 cuentas
y el único admin quedan).

- Borrado en producción: 4 solicitudes (con su cascada), las 3 habilitaciones de
  contenido que salieron de ellas (`content_grants.application_id` es
  `on delete set null`: sin borrarlas las cuentas habrían conservado el acceso a
  `programa`) y los 7 avisos del panel. Los formularios de salud, consentimientos,
  comprobantes y correos programados estaban en 0.
- **Respaldo previo** (con datos personales, fuera del repo):
  `~/Escritorio/things/cosmic-eagle-material/backup-solicitudes-2026-10-28.json`.
- No se tocó: cuentas, viajes, artículos, FAQs, testimonios, legales, medios de
  cobro, códigos de acceso ni documentos de Envío material.
- **Ojo para la simulación:** los correos salen de verdad. Con direcciones reales
  les llegan los mails de aprobación y pago; conviene usar alias `+prueba`.

### 2026-10-28 (noche) — Rama `ia`: asistente de IA del panel, etapa 1

Arranca el proyecto de que un agente opere la plataforma (`docs/IA.md`). Rama `ia`,
sin pushear ni mergear.

- **Hecho:** sección `/admin/ia` (grupo Comunicación → Asistente) con chat en
  streaming; `/api/ia/chat` con sesión + `is_admin` verificados en el servidor;
  agente `ToolLoopAgent` (AI SDK v7, `deepseek-flash`) con 4 herramientas de
  **lectura**; tabla `ai_agent_log` (migración aplicada en producción, RLS admin).
- **Decidido:** el modelo ve nombres, no mails ni teléfonos, y nada de salud
  (columnas listadas a mano en cada herramienta). SDK y no `fetch` directo, por la
  aprobación de herramientas firmada que trae la v7.
- **Medido antes de construir:** 7 casos con `deepseek-flash` y 4 herramientas
  inventadas (pedido completo, datos faltantes, año inferido, desambiguación,
  pedido peligroso): sin alucinar ids ni claves, y avisa cuando le falta una
  herramienta. No probado todavía con 30 herramientas ni bajo intento de forzarlo.
- **Verificado:** tsc y eslint limpios; `e2e/ia.panel.spec.ts` pasa; capturas de
  escritorio y móvil. Dos cosas que salieron de la prueba: el agente avisó solo
  que el "Retiro en Los Vilos" sigue `open` con fechas ya pasadas, y que hay
  sesiones de octubre `completed` sin inscriptos.
- **Para producción:** cargar `DEEPSEEK_API_KEY` en Vercel (Production). Las dos
  keys que se pegaron en el chat durante la configuración hay que borrarlas en
  DeepSeek.
- **Pendiente:** etapa 2 (escrituras con confirmación, firma y deshacer), imágenes
  por la UI, y el motor compartido con WhatsApp.


## 2026-10-29 — Envío material pasa a HTML subido

El editor de bloques de "Envío material" (28/10) no les gustó: no tienen tiempo
de armar documentos en el panel. Lo que piden: subir HTML ya hecho, sacar link,
cargarlo también en Contenidos con selector de categoría, y un botón de
compartir al lado de cada contenido.

- Migración `20261029140000_html_subido.sql`: `materiales.html`,
  `articles.body_format`, y `shared_article`/`shared_material` recreadas.
- Se sacó `MaterialDocument`, `lib/material.ts` y el e2e del editor.
- `HtmlFrame` (iframe sandbox sin `allow-same-origin`) dibuja todo HTML subido.
- `ShareButton` en `/contenidos/[slug]`. Ver `docs/MATERIAL.md`.
- Se borraron los 2 documentos viejos de `materiales`, sus 6 imágenes y las
  columnas del editor (`20261029150000_materiales_solo_html.sql`).

### 29/10 (más tarde) — una foto por categoría en Contenidos

La organización no quiere cargar una foto por artículo: **la imagen la pone la
categoría** (`articleCover()` en `src/lib/article.ts`, archivos en
`public/img/categorias/`, con su `object-position`). Salud=1, Evolución=2,
Tecnología=4 (según la numeración de los archivos que mandaron), Preparación=6 y
Testimonios=5 (elegidas por afinidad: anillo = ciclo/integración, torso con
destello = testimonio). Se sacó el campo "Portada" del formulario de contenidos;
`articles.cover_url` queda en la tabla, sin uso (3 artículos tenían una propia).
Los HTML subidos ya no se abren "en línea" en la biblioteca: la tarjeta navega
a la página del contenido, donde viven en su iframe.


## 2026-11-04 — El asistente de IA sabe cómo funciona la página, lee los contenidos y administra el acceso

Pedido de Ignacio: que la organización deje de preguntarle cómo funciona la
plataforma y lo resuelva el asistente del panel. Detalle técnico en `docs/IA.md`
("Guía de la organización…" y "Control de acceso…").

- **Guía** (`docs/GUIA_ORG.md`, 15 temas, en el lenguaje de la organización, con
  **[PENDIENTE]** donde nadie decidió y **[CONFIRMAR]** donde no está verificado) +
  `consultar_guia(tema)` y `guia_sin_respuesta` (deja en `ai_agent_log` lo que no
  supo contestar). El archivo viaja al bundle de Vercel por
  `outputFileTracingIncludes` en `next.config.ts`. **Es el doc que hay que
  actualizar el mismo día que cambie una regla de la plataforma.** `docs/ROLES.md`
  está viejo y no se usó como fuente.
- **Contenidos:** `buscar_en_contenidos` / `leer_articulo`. Los 31 artículos suman
  ~225.000 caracteres: en el prompt costarían ~60.000 tokens por mensaje, así que se
  busca por comienzo de palabra y se lee completo bajo demanda.
- **Cronología:** `momento()` trae los días ya calculados (el modelo restaba
  fechas); el prompt separa lo sucedido de lo próximo. Auditado con
  `e2e/ia.cronologia.panel.spec.ts`. **Trampa del CRM:** "viajero" = tiene una
  reserva *aprobada*, aunque el evento no haya pasado.
- **Acceso:** `ver_acceso`, `cambiar_acceso_contenidos`, `habilitar_acceso` /
  `quitar_acceso`, `cambiar_acceso_por_evento`, `crear_codigo_acceso`,
  `cambiar_estado_codigo`. Tarjeta de aprobación calculada en el servidor, ⚠ en lo
  que abre contenido, sin tocar roles ni borrar. Verificado con dos e2e que
  escriben en la base real y limpian lo suyo.
- **Bug corregido: el historial del asistente nunca se guardaba.** `route.ts` hacía
  `upsert` sobre `ai_conversations`; el `ON CONFLICT DO UPDATE` de PostgREST pisa
  también `id` y `user_id`, y la migración solo da UPDATE sobre `(title, page,
  messages, updated_at)` → `permission denied` en cada turno. Ahora update y, si no
  existe, insert. **Regla general:** con grants por columna, un `upsert` falla
  aunque la fila ya exista.
- **Burbuja vs. sección Asistente:** mismo componente, mismo endpoint, mismos
  permisos (verificado en vivo). Solo cambian el contexto de pantalla y las
  sugerencias.
- **Datos del panel que el asistente dejó a la vista:** el retiro de noviembre se
  llama "13-20" pero está cargado del 13 al 18; hay dos "Sesión en Santiago"
  idénticas (3 y 4/10); los 3 eventos de octubre no tienen reservas (el historial
  previo a la plataforma no está en el sistema); **no hay ningún contenido
  publicado del nivel «programa»**.
- **Pendiente / ideas:** acciones en lote con aprobación (avisos a viajeros), plazos
  de los correos programados en la base, secuencias de correos (proyecto grande), la
  guía revisada por Sofía en los **[PENDIENTE]** de pagos.


## 2026-11-06 — editor de correos, moneda por experiencia, descuentos y CRM

- **Editor de correos** (`/admin/correos`): asunto, título, párrafos y botones de los
  8 correos del embudo, con variables `{nombre}`, `**negrita**`, vista previa en vivo y
  «Restaurar». Registro y textos por defecto en `src/lib/email/templates.ts`; lo editado
  en `email_templates` (RLS: lee cualquier sesión, escribe el admin). El marco, el saludo
  y los datos de pago siguen en código. El mensaje libre del CRM no entra: ya es texto libre.
- **Moneda por experiencia**: `trips.currency` (CLP/USD/EUR). Reemplaza la regla de
  «todo en USD» del 02/09. Pasa por pantallas públicas, panel, correos y cron.
- **Descuentos** (`/admin/descuentos`): `discount_codes` + `applications.discount_code_id`
  /`discount_amount`. Trigger `private.apply_discount` recalcula el monto al insertar.
  El postulante valida con `check_discount_code` y ve el suyo con `my_discount_codes`
  (no hay SELECT sobre la tabla: no se pueden enumerar códigos). El descuento se resta en
  /cuenta, /solicitar, mail de aprobación, saldo y panel de pago.
- **CRM**: filtros combinables (varias categorías por eje), casillas por fila, correo a
  las tildadas o al grupo, eliminar (botón visible + «Eliminar tildadas»).
- Sin probar en navegador; sí `tsc`, eslint y una prueba SQL del trigger.


## 2026-11-17 — correcciones de Chloe y Sofía (multiagente)

Entrega: `docs/entregas/2026-11-17-correcciones-web/` (docx con 7 puntos + definiciones).
Se repartió en 4 agentes con worktree y uno de sólo lectura; todo integrado en la rama
`integracion-correcciones-1711` (merge sin conflictos). **Mergeada a `main` y pusheada el 18/11** (ver entrada siguiente).

- **Acceso (1 y 7.1):** `src/proxy.ts` redirige con 307 a `/cuenta?next=` si no hay sesión en
  `/viajes`, `/contenidos` y subrutas (también `/en`). Lista única en `src/lib/protected-routes.ts`.
  Abiertas: inicio, nosotros, faqs, términos, privacidad, cuenta. Sin tocar `/compartido` ni `/material` (token).
- **URLs en inglés (7.2):** `pathnames` de next-intl (`/en/about-us`, `/experiences`, `/content`,
  `/privacy`, `/terms`, `/account`, `/shared`; apply/health/consent), redirects 301 de las viejas.
  Helper `src/i18n/localize-href.ts`. Una ruta pública nueva hay que declararla en `routing.ts`.
- **Estados (6.6):** `effectiveTripStatus` (`src/lib/trip-status.ts`), calculado al leer, sin migración;
  el cron `cerrar-eventos` ahora guarda `completed` el mismo día del fin.
- **6.5 sin reproducir:** se agregó bloque «Estado de tu solicitud» en `/solicitar` a ciegas. Falta saber
  con qué estado y desde dónde (mail o detalle) se vio la página vacía.
- **Mecánico:** 4.2, 4.3, 5.2 («Fundadora»), 6.1 (prefijos alfabéticos), 6.3 (`cardTitle`), 6.4.
  **El agente sacó del inicio la frase atmosférica y la franja dorada de Contenidos sin que el doc lo pidiera: confirmar con Sofía o revertir.**
- **Idioma y errores (2 y 6.2):** namespace `Screening` y `Forms`, `ValidatedForm` con `noValidate`,
  correo «Recibimos tu solicitud» en el idioma de la request. El inglés es traducción mía: que lo revise Sofía.
  Siguen en español: encabezado de `/solicitar`, HealthForm, ConsentForm, otros correos (haría falta guardar locale).
- **Tipografías (3):** `~/Escritorio/Listado-Tipografias-Cosmic-Eagle.html`, para mandar a Chloe.

**Verificado en la rama integrada:** `eslint src` 0 errores (9 warnings previos), `tsc` sobre src 0 errores,
`i18n:check` OK (402 claves), `pnpm build` pasa. (`pnpm lint` a secas da miles de errores porque recorre
`.claude/worktrees/` y `.next`: borrar los worktrees antes de usarlo.)

**Pendiente:** probar a mano login con `next=`. Si `nosotros.estela.title`
sigue diciendo «Estela, founder», está guardado en `site_content`. Animaciones, T&C, política de
reserva e Instagram esperan a las clientas. Los worktrees `.claude/worktrees/agent-*` se pueden borrar al integrar.

## 2026-11-18 — merge a `main`, aviso a Sofía y listado de tipografías corto

- **Merge y push:** `integracion-correcciones-1711` entró a `main` en fast-forward
  (`4e5b64d..2fc9bba`, 40 archivos, +1122/−385). Sin migraciones: `trip_status` ya
  tenía `completed`, «En curso» se calcula al leer, y el cuadro «Estado de tu
  solicitud» lee columnas que ya existían. Rama local borrada; los worktrees de los
  agentes ya no estaban.
- **Verificado en `cosmic-eagle.vercel.app`:** `/viajes` sin sesión da 307 a
  `/cuenta?next=%2Fviajes` y `/en/about-us` da 200. `cosmiceaglejourney.com`
  sigue con la pantalla de mantenimiento, así que ahí no se ve nada de esto.
  **No se probó a mano** el login con `next=` ni la postulación en inglés.
- **Aviso a Sofía** (texto plano, mismo día): qué cambió, y seis cosas para que
  revise o conteste: (a) la frase atmosférica del inicio y la franja dorada de
  Contenidos, que un agente sacó sin que el documento lo pidiera; (b) el inglés
  de formularios y correo, traducido por nosotros; (c) lo que sigue en español
  (encabezado de `/solicitar`, salud, consentimiento, otros correos); (d) el
  punto 6.5, que no se reprodujo; (e) «Estela, founder» guardado en
  `site_content`; (f) probar el ingreso con cuenta real.
- **Tipografías (punto 3 de Chloe):** además del listado largo, hay una versión
  corta en `~/Escritorio/Tipografias-Cosmic-Eagle-RESUMEN.pdf` (y `.html`): una
  tabla de 5 roles, los 7 desajustes que más se repiten y el detalle por página.
  Lleva una **aclaración**: el sitio usa Sorts Mill Goudy y Montserrat (libres),
  no LTC Goudy Old Style ni Dolly Pro del manual (de pago, archivos sin licencia).
  Las filas del detalle por página no traen el texto de ejemplo; si Chloe lo
  necesita, va el listado largo.
- **Queda abierto:** borrar `origin/spike/i18n` (0 commits sobre `main`); el
  `stash@{0}` del 07/10 (18 archivos, casi seguro obsoleto, sin mirar);
  `docs/entregas/2026-10-28-texto-egipto/` sin commitear; confirmar la base real
  tiene todas las migraciones (el MCP de Supabase no conectó).


## 26/11 — Aviso de comprobante de pago por mail

Pedido de la org: enterarse por mail cuando alguien completa el pago de la
inscripción, y no perder el seguimiento en el panel. Como no hay pasarela, "pagó"
para el sistema es **subir el comprobante**. Mail nuevo `ComprobanteRecibido` a
`ORG_NOTIFY_EMAIL` (default booking@) desde `uploadPaymentProof`, y la regla de
"Confirmar pago" del CRM ahora también ve el comprobante del saldo después de la
seña. Detalle en `docs/NOTIFICACIONES.md` §3. Verificado: `tsc`, lint, render del
mail. Sin probar end-to-end.


## 02/12 — /viajes: experiencias pasadas, descripción por tipo y selector arriba

Pedidos de la organización y ajustes de Ignacio en vivo, sobre `localhost`:

- **Las experiencias que ya pasaron se muestran** (que las nuevas no queden
  solas). La consulta trae también `completed` y lo vencido; van después de
  las vigentes, de la más reciente a la más vieja. "Ya pasó" es
  `effectiveTripStatus` (una Sesión termina el día que se hace). Se apagan sin
  cartel nuevo: portada en blanco y negro, **velo negro** encima (no
  `opacity`: dejaba pasar el dorado de la cartelera y se veía marrón), sin el
  levante del hover y botón en contorno. Sólo queda la píldora «Finalizado».
- **Descripción por tipo** (texto literal de la organización en
  `Viajes.intro.*`, reemplaza `Viajes.about.body`). Con un filtro va entera, en
  columnas que se pueden partir (con `break-inside-avoid` no se balanceaban y
  quedaba un hueco). Con «Todas» va sólo el arranque de cada una, lado a lado,
  con «Ver más» (copy nuestro) que elige el filtro: las dos enteras obligaban
  a scrollear. El inglés es traducción nuestra, sin revisar.
- **Título, selector y descripción van juntos arriba** (`ExperienceIntro`): el
  título dice la categoría y el selector salió de la franja dorada. El filtro
  vive en `?tipo=`; `ExperienceFilter` lo lee con `useSearchParams`, que Next
  sincroniza con `replaceState`.
- Verificado en el browser en desktop (con la sesión de Ignacio); **mobile sin
  medir** (la ventana no se dejó achicar).
- **Propuesto, sin hacer:** que las pasadas arranquen siempre en una fila nueva
  (en Retiros se leía como línea de tiempo invertida). Y las tarjetas con
  descripción corta dejan hueco sobre el botón.


## 09/12 — Feedback mobile de la organización: grupo A

Llegó el feedback de la versión móvil (15 puntos, revisado con Margarita),
copiado en `docs/entregas/2026-12-09-feedback-mobile/FEEDBACK.md`. Se hizo
sólo lo que no necesita respuesta de ellas:

- **Prefijo +56 por defecto** (`DEFAULT_PHONE_COUNTRY = "CL"`). Afecta también
  a `splitPhone`: un teléfono guardado sin código reconocible cae en Chile.
- **Español neutro** en `/solicitar`: «estamos aquí» (la lista de pasos, que
  también se ve en el paso del consentimiento), «sube el comprobante aquí
  abajo», «desde aquí» y el placeholder «Pagué la primera mitad».
- **«escribinos a… y subí el comprobante acá abajo» no está en el código**: es
  el campo `instructions` de los medios de pago en la base. Se corrige desde
  `/admin/pagos` (ES), sin deploy.
- **Seña → reserva en todo lo visible**: pantalla de estado («Recibimos tu
  reserva»), el párrafo de las dos opciones, el texto por defecto del mail [2],
  las etiquetas de `/admin/correos`, el panel («Reserva pagada», «Registrar la
  reserva»), el form de experiencias y el asistente de IA. En la base sigue
  siendo `deposit_paid` / `deposit_amount` y las keys `*_sena` de las
  plantillas **no se renombran** (lo editado quedaría huérfano). Si alguien
  editó un mail desde `/admin/correos` con «seña», esa versión le gana al
  default: revisar ahí.
- **Biblioteca por categoría y alfabética** (`compareArticles` en
  `src/lib/article.ts`), en `/contenidos` y en `/admin/contenidos`, que ahora
  muestra un encabezado por categoría. **Se sacaron las flechas de orden
  manual** del 14/10 (`MoveArticleButtons`, `moveArticle`): con orden
  alfabético no hacían nada. `sort_order` queda en la base, sin uso en la
  biblioteca (el asistente de IA todavía ordena por ahí).
- Verificado: `tsc` y lint limpios. **Sin mirar en el browser.**
- **Detalle de experiencia sin scroll reveal** (`/viajes/[id]`, la misma página
  para Viajes y Sesiones): a la organización no le gustaba que en mobile el
  contenido apareciera tarde y la pantalla quedara vacía a mitad de scroll
  (además iba con `once: false`, así que se volvía a esconder al salir). Se
  sacaron el `reveal` de la `CreamSection`, el `Reveal` de la banda de cierre y
  todos los `RevealItem`: todo está visible desde que carga. `tsc` y lint
  limpios, sin mirar en el browser.
- **Asistente: clip para adjuntar audio y portada, y traducciones** (detalle en
  `docs/IA.md`, sección del 09/12). Pedido de Ignacio: que la org pueda subir
  los audios desde la IA. Y Sofía le pidió corregir el inglés del retiro de
  Egipto y le respondió pidiéndole el texto: no tenía cómo leer el inglés
  cargado. Nueva `ver_textos_viaje` + regla en el prompt.
- **Los dos audios** de la org (Preparación e Integración, 22 y 27 MB en MP3 a
  320 kbps) **no entran en `site-assets`, que tiene tope de 8 MB** — tampoco por
  el panel. Se pasaron a AAC 80 kbps (5,8 y 6,9 MB) en
  `~/Escritorio/things/cosmic-eagle-material/audios-2026-12-09/`, junto a los
  originales. Van a «Preparación para el viaje cósmico» e «Integración después
  del viaje», que **no tenían audio**: no se reemplaza nada. **Subidos el mismo
  día** con la secret key (`sb_secret_…`, ahora en `.env.local` como
  `SUPABASE_SERVICE_ROLE_KEY`) a `site-assets/articles/audio/` y asignados a
  `audio_url`; la URL pública responde 200 `audio/mp4`. Sin mirar el
  reproductor en la página (pide sesión).
- **Pendiente: las claves «legacy» de Supabase se retiran a comienzos de
  2027** (aviso del dashboard). Antes de eso hay que pasar
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Vercel y local) a la `sb_publishable_…` y
  la service role de Vercel a una `sb_secret_…`. Sólo variables de entorno.
- **Medios de pago, texto neutro** (punto 6): en los dos activos (euros y
  Mercado Pago) «escribinos a… y subí el comprobante acá abajo» → «escríbenos
  a… y sube el comprobante aquí abajo», directo en `payment_methods.instructions`.
  El mail dice `Booking@` con mayúscula: es texto de ellas, se avisó y no se tocó.
  `email_templates` no tiene filas: los mails salen con los textos del código.
- **Punto 5 (Global66, PayPal, Encuadrado)**: Global 66, Paypal y Wise **ya
  existen en `/admin/pagos` pero están inactivos** (Paypal con 29 caracteres de
  instrucciones, Wise sin moneda). Ninguna experiencia abierta tiene link de
  pago (Encuadrado), y las dos Sesiones de diciembre no tienen portada.
- **Agregar al calendario** (punto 12, «ya lo habíamos pedido»). Con el cupo
  reservado (`deposit_paid`, `paid` o `waived`), en tres lugares: el mail de
  cupo reservado/pago (`PagoRegistrado`, textos editables en `/admin/correos`:
  `calendario`, `calendario_google`, `calendario_ics`), la tarjeta de cada
  reserva aprobada en `/cuenta` y la pantalla de la solicitud
  (`AddToCalendar`). Dos links: Google Calendar (URL con los datos) y un `.ics`
  que sirve `/api/calendario/[id]` (público como la página de la experiencia,
  sin borradores, `?lang=en`). `src/lib/calendar.ts`: un **Retiro** va de día
  completo (sus horas son check-in/out, 15:00 y 10:00); una **Sesión** con su
  horario, **sin zona horaria** (hora tal cual cargada; sin hora de fin, dos
  horas). Sin dirección exacta (es del bloque que no se publica). UID estable
  por experiencia. Verificado: `.ics` de una Sesión y del Retiro de Egipto
  contra la base real, 404 con id inválido, preview del mail ES/EN, build.
  **Sin probar importándolo en un calendario real ni en el celular.**

### 2026-12-10 — Logo del águila en los correos

- Pedido de la organización: los mails que manda la página llevan el logo
  oficial. Va en `BaseLayout` (todos los correos de la app, arriba de todo, 180px
  de ancho), es `public/logo.png` servido por URL **fija a producción**
  (`https://cosmiceaglejourney.com/logo.png`), no `NEXT_PUBLIC_SITE_URL`: un
  correo mandado desde dev o un preview tiene que mostrarlo igual. Es la única
  imagen del marco "sin diseño" del 01/12; con imágenes bloqueadas queda el
  `alt`. También en `supabase/templates/recovery.html`, que **hay que volver a
  pegar a mano** en el dashboard de Supabase. Verificado en el preview del mail.
- **Lo que querían era el círculo de la bandeja de entrada**, no el logo
  adentro del mail. Ese avatar no viaja en el mail: Gmail muestra la foto de
  perfil de la cuenta de Google que manda (o BIMI, descartado por el
  certificado pago). `hola@` no es una casilla —nadie tiene contraseña—, así que
  `RESEND_FROM` pasó a `Cosmic Eagle <booking@cosmiceaglejourney.com>` en
  Vercel producción + redeploy. `booking@` existe y la leen ellas (queda
  cerrado el pendiente de confirmarla). La foto de perfil la cargan ellas en
  Gmail: el águila sola, oro sobre `#05125A`, 512px, en
  `cosmic-eagle-material/avatar-correo/`. El logo adentro del mail queda.
  Pendiente: el remitente de los correos de auth (Supabase → SMTP Settings)
  sigue en `hola@`.

### 2026-12-11 — Párrafos sin scroll reveal (pedido de la organización, punto 4)

Pedido literal: «Eliminar todas las animaciones de texto, esas en que el texto
se va cargando de a poco al hacer scroll. Todos los textos fijos y cargando de
una.» **Alcance aclarado por Ignacio** (después de una primera pasada que sacó
de más): se refiere a los **párrafos y bloques de texto comunes** que entraban
con fundido. Se quedan animados el relato de la home (`ScrollStory`, «la de
entrada»), la frase grande del manifiesto, `WordSequence` y todo lo decorativo
(zoom del hero, login, flechita, fundido de testimonios).

- **`Reveal`, `RevealItem` y `RevealLine` ya no animan**: misma firma (no se
  tocaron las ~40 llamadas), pintan el contenido tal cual y dejaron de ser
  client components. Los props de movimiento se aceptan y se ignoran.
  `TitleRule grow` sin efecto (el filete crecía colgado del `Reveal` padre).
- **El motor animado sigue, con otro nombre**: `MotionReveal` / `MotionItem` /
  `MotionLine` (`src/components/ui/MotionReveal.tsx`, copia exacta del
  anterior). Lo usan sólo el `#manifiesto` de la home y `WordSequence`.
- **`StickyStory` («Quiénes somos» de /nosotros)** quedó fija (párrafos que se
  encendían de a uno con el scroll; en mobile ya estaba apagado). **Consultado
  a Ignacio, pendiente de confirmar.**
- Verificado con `next start` en Chromium, 1440 y 390: el manifiesto y las
  palabras arrancan en opacidad 0 y llegan a 1 al entrar en pantalla; el relato
  apaga el blanco y enciende el botón con el scroll; 0 párrafos ocultos en
  «Nuestro propósito» y en /nosotros; 0 errores de consola.

### 2026-12-16 — Encuesta de experiencia como correo [9]

Pedido de la organización: «podemos sumar esta encuesta al fin de las
comunicaciones, post experiencia». Llegó como `Cosmic_Eagle_Encuesta.docx`
(copiado a `docs/entregas/2026-12-16-encuesta/`): siete preguntas, seis
cerradas y una abierta, y el encabezado dice que es **anónima**.

- **Es el [9] «Tu mirada»**, que ya tenía enum (`feedback`) y plazo
  (`FEEDBACK_DAYS` = 8 días después del último día). Faltaba el formulario.
- **Anónima de verdad** (migración `20261216120000_experience_survey.sql`): dos
  tablas que no se tocan. `survey_invites` (una por solicitud, con el token del
  link y `used_at`) y `survey_responses` (sólo `trip_id` + respuestas, sin
  usuario ni solicitud ni token). Las une `submit_survey(token, …)`,
  `security definer`: marca la invitación usada e inserta la respuesta. Nadie
  tiene INSERT directo; el token evita que sea un buzón abierto (una respuesta
  por invitación). La lectura de antes de responder es `survey_invite(token)`.
- **Página `/encuesta/[token]`** (`/en/survey/[token]`), sin sesión, con el
  look del embudo. Texto **literal** de la organización en `src/lib/survey.ts`;
  el inglés es traducción nuestra (pasar a revisar). «Ninguno.» se guarda como
  arreglo vacío y desmarca el resto; «No tenía intenciones específicas» como
  `intentions = null`. Las preguntas 1 a 6 son obligatorias.
- **Correo `EncuestaExperiencia`**, editable en `/admin/correos` (clave
  `encuesta`). Texto del [9] de Sofía con una frase cambiada por la del
  encabezado de la encuesta.
- **Cron**: la regla [9] es la única posterior al viaje. Le llega a quien tenía
  el cupo reservado (pagado, seña o sin cargo), entre 8 y 15 días después del
  último día (`FEEDBACK_WINDOW_DAYS` = 7, inventado: sin ventana, al activarse
  le habría llegado a todo el que viajó en el año). La consulta pasó a filtrar
  por `end_date >= hoy − 15` y las reglas previas cortan en `dueEmails`. La
  invitación se escribe (upsert) antes de mandar el correo.
- **Panel `/admin/encuestas`** (grupo Comunicación): promedios, % que
  recomienda, % primerizos, ranking de qué mejorar y comentarios, filtrable por
  experiencia. Sin nombres, a propósito.
- **Fuera**: la pregunta de autorización de testimonio que sugería Sofía no
  está (choca con el anonimato).

### 2026-12-16 — El relato de la home, fijo (pedido de la organización)

Pedido: la animación de entrada de la home, «la que va marcando las palabras»,
no va más animada. Es `ScrollStory` (`#relato`): el tramo de 350vh con el texto
pegado en pantalla, el blanco que se apagaba dejando las frases clave y las
frases viajando al centro antes del botón.

- **Ahora siempre se dibuja lo que antes salía con `prefers-reduced-motion`**:
  los párrafos con las frases clave en oro (serif) y el botón abajo, en una
  sección de alto natural. Se fue el motor (medición de offsets,
  `useSectionProgress`, `TravellingKeyword`, `useThreshold`); queda en git en
  `94d0088`. Sigue siendo client component sólo por el botón (sesión + aviso).
- **Cuerpo**: ya no sigue al alto de pantalla (`min(1.9vw, 3.1vh)` existía por
  el sticky que recortaba); queda `clamp(1rem, 1.9vw, 1.375rem)`.
- **Se va el error de hidratación** que arrastraba la home (el árbol cambiaba
  con `useReducedMotion`).
- **Queda animada**: la frase manifiesto de arriba (`MotionReveal`) y el
  zoom/video del hero.
- Verificado con `next start` en Chromium, 1440×900 y 390×844, sin reduced
  motion: la sección mide 653/705px, 0 elementos con opacidad distinta de 1,
  0 errores de consola. Capturas de `capturas-sitio` actualizadas (una sola
  toma del relato en vez de dos).

### 2026-12-16 — Dashboard «Retiros» y velo de los desplegables del navbar

- **Dashboard** (`/admin`): «Viajes» → «Retiros» en los links de «Próximas
  experiencias» y en el detalle de «Experiencias activas». «Próximo viaje»
  queda: abarca los dos tipos.
- **Desplegables del navbar**, pedido de la organización («un poco más de
  opacidad en el sombreado, que no se transparente tanto con el fondo»). El
  fondo de `nav-dropdown-veil` ya era opaco: transparentaba la **máscara**,
  llena sólo en el tercio central y hasta el 38% del alto. Ahora llena entre el
  16 y el 84% del ancho y hasta el 72% del alto (mismo borde que se disuelve),
  velo vertical algo más denso y `backdrop-filter` de `blur(10px)
  brightness(0.62)` a `blur(14px) brightness(0.45)`. Comparado con capturas
  antes/después en `next start`, 1440, desplegable de Nosotros sobre el hero.

### 2026-12-16 — Asistente: retoma la charla abierta y ventana más chica

Ver `docs/IA.md` (sección del 16/12). El historial sí se guardaba; lo que se
perdía era la charla abierta al salir del panel. Ahora se recuerda su id en el
navegador y se trae de la base al volver. Ventana de 400×640 a 352×512px.
Sin probar en el browser (faltan las credenciales del admin de prueba).

### 2026-12-16 — Aviso a la organización por cada respuesta de la encuesta

Pedido: «que le llegue un mail a la org, "Tal persona contestó la encuesta"».
**Choca con la encuesta**, que la propia organización presenta como anónima.
Decidido con Ignacio: **aviso sin nombre**. Correo interno
`EncuestaRespondida` a `ORG_NOTIFY_EMAIL` (default booking@), desde
`submitSurvey` con `after()` para no demorar la respuesta: experiencia, las
cinco respuestas cerradas, qué mejorar, el comentario y botón a
`/admin/encuestas`. Si alguna vez quieren el nombre, la encuesta deja de ser
anónima y hay que sacar «es anónima» del texto de ellas y del correo [9].
- **Migración aplicada en producción** el 16/12 por MCP. Prueba de humo en una
  transacción revertida: invitación encontrada, primera respuesta `ok`, segunda
  `used`, comentario recortado; `anon` sin SELECT/INSERT sobre
  `survey_responses`, sólo EXECUTE de las funciones. Advisors: los avisos nuevos
  (funciones `security definer` ejecutables por anon, `survey_invites` sin
  policies) son intencionales, mismo patrón que `shared_material`.

### 2026-12-16 — Velo de los desplegables, segunda vuelta

La primera versión (máscara rectangular ensanchada al 16–84% × 72%) quedó como
una **sombra cuadrada, bruta** (Ignacio). Ahora la máscara es un
`radial-gradient` elíptico (`ellipse 50% 58% at 50% 40%, #000 52%,
transparent`): sin esquinas, se disuelve pareja hacia los cuatro lados y su
centro lleno es mayor que el tercio original. `backdrop-filter` en
`blur(12px) brightness(0.52)` (original 10px/0.62). Comparado en `next start`,
1440, sobre el hero de /nosotros y sobre las bandas azules de la home.

### 2026-12-16 — El asistente recuerda entre conversaciones

Pedido de la organización. Tabla `ai_memories` (notas cortas del equipo, sólo
admins), cargadas en las instrucciones de cada charla; herramientas `recordar` y
`olvidar` sin tarjeta de aprobación. Guarda sólo cuando se lo piden. Detalle en
`docs/IA.md` (sección del 16/12). Migración `20261216150000_ai_memories.sql`.
- **Migración aplicada en producción** el 16/12 por MCP: anon sin acceso, authenticated sin UPDATE, 3 policies de admin.

### 2026-12-17 — Preguntas frecuentes sin espacio entre párrafos

Pedido de la organización: el aire entre un párrafo y otro de cada respuesta
sobraba. Era el `space-y-4` de `FaqList`, no el texto (los `\n\n` de
`home-faqs.ts` siguen partiendo los párrafos). Vale para las dos listas: la de
la home (ES y EN) y la de `/faqs`.

### 2026-12-20 — Correcciones de la organización del 18/12 + botones de /viajes

Documento en `docs/entregas/2026-12-18-correcciones-org/` (8 puntos, con
capturas del iPad). **Nada verificado en el browser**: `/viajes`, el detalle y
`/contenidos` piden sesión y `.env.local` no tiene `E2E_ADMIN_*`. Pasaron tsc y
lint.

- **Tres tipos de botón en /viajes** (reclamo aparte de la org). La regla del
  15/09 («un solo botón») vivía en `CtaLink`, pero los filtros (24/09) y el
  «Ver más» (02/12) se armaron con clases propias y nunca la heredaron. Ahora
  `ctaClassName(tone, size)` sale de `CtaLink` y la usan los `<button>`: filtro
  elegido `goldSolid`, el resto y «Ver más» contorno `gold`. **Un botón nuevo
  con forma propia es el mismo error otra vez.**
- **«Viajeras chilenas» fuera** (pedido de la org): sin título ni filete sobre
  el video de Testimonios, sin `videoTitle` en los mensajes, y el slot de
  multimedia se llama «Video de testimonios». El ancla `#viajeras-chilenas` se
  queda: hay links compartidos.
- §1 Propósito, Enfoque (y Estela) a `md:text-body-lg`, como el relato blanco.
- §2–3 Debajo de los filtros, `md:mt-32` (~ un párrafo de cinco renglones) en
  las dos vistas. **Interpretado**: §2 también se puede leer como el espacio
  entre el subtítulo en cursiva y las columnas; ese quedó en 32px (era 20).
- §4 Subtítulo en cursiva de `lead` a `headline-md` / `md:headline-lg`.
- §5 **Condiciones con viñetas suben a «Qué incluye»**: `parseTextGroups`
  (`src/lib/text-groups.ts`) parte el texto en grupos (renglón sin viñeta =
  título) y cada grupo va en una tarjeta crema. Sin viñetas, las Condiciones
  siguen abajo del formulario (las de pago de las Sesiones). La línea corta de
  `includes` de Egipto quedó redundante: que la borren del panel.
- §6 «Leer testimonio completo» duplicado en el iPad: el código lo dibuja una
  vez; el fantasma estaba 12px abajo, lo que se movía al entrar. Hipótesis:
  resto de pintado de Safari. La transición de `TestimonialViewer` quedó sólo
  en opacidad. **Confirmar en el iPad.**
- §7 Fecha duplicada en los correos: `emailTripDates` deja `{fechas}` vacío si
  el nombre ya trae el año de inicio, y `fill` se lleva el paréntesis. Los
  recordatorios y el `cuando` de Datos finales usan el rango siempre.
- §8 Portadas por contenido: no es código (cada artículo ya tiene `cover_url`;
  31 de 34 están vacíos y caen al globo). Es cotizar 31 imágenes.

### 2026-12-20 — Desplegable de Contenidos, caja del navbar y experiencias pasadas

Del chat de Sofía (18/12) y un reclamo de la organización.

- **«Apretás Preparación e Integración y vuelve arriba»**: los temas del
  desplegable son `Link` de Next, que al navegar sube al principio de la
  página; el tema cambiaba, pero debajo del hero. `ContentLibrary` ahora baja
  a la biblioteca en un efecto sobre el tema activo (después del scroll de
  Next, doble `rAF`), también al llegar desde otra página con `?categoria=`.
  Una visita sin tema arranca en el hero. El tema ya bajado se anota en una
  ref al bajar de verdad, por el doble efecto de StrictMode. Sin verificar en
  el browser (`/contenidos` pide sesión).
- **Desplegables del navbar: vuelven a ser una caja** («probemos una caja con
  líneas finas en el borde»). `nav-dropdown-veil` sin máscara, `inset: 0` y
  filete dorado al 45%; se quedan el fondo `fixed` que continúa el navbar y el
  desenfoque. Ancho 21rem → 18rem (`-ml-[9rem]`, van juntos) y sin el `pb` de
  54px que pedía la máscara. Medido en dev a 1440: entra «Preparación &
  Integración» con candado en un renglón.
- **Experiencias pasadas sin blanco y negro** («buscar una alternativa a que no
  se ponga blanco y negro»): fuera el `grayscale` y el velo negro; la portada
  queda en color con `saturate-[0.55] brightness-[0.88]`. Siguen la píldora
  «Finalizado», el botón de contorno y la tarjeta que no se levanta.

### 2026-12-20 — El desplegable deja de ser una caja literal

La caja del 18/12 se leía demasiado «cuadrada». Fuera el `border` de cuatro
lados de `nav-dropdown-veil`: el marco se sugiere. Arriba el filete del que
cuelga el menú (igual que antes); abajo un filete espejo, más tenue, con un
rombo chico; a los costados dos hilos de 1px (capas de fondo) que se encienden
en el centro y se apagan antes de las esquinas. Ninguna línea toca una
esquina. `pb` del `ul` 10 → 16px por el rombo. Mirado en dev a 1440.

Segunda vuelta, el mismo día: «sigue siendo un rectángulo». Lo que se leía
como caja era el fondo, no el borde. El panel ahora tiene **las esquinas en
bisel** (`clip-path` de 14px, que recorta también el `backdrop-filter`): el
velo se pinta de dorado al 42% y el fondo va en un `::before` 1px adentro con
el mismo bisel, así el filete sigue el contorno. Fuera los hilos laterales y
el filete de abajo; quedan el filete y el rombo de arriba y un rombo chico
abajo, al centro.

Tercera vuelta: ninguna de las dos quedó. Se armaron ocho opciones en un HTML
(`~/Escritorio/desplegable-opciones.html`) y se eligió **D · esquinas
ornamentales**: el panel sin borde y cuatro escuadras de 1px (brazos de 22px,
dorado al 90% hasta la mitad y apagándose hacia afuera), en un `::after` de
`nav-dropdown-veil`. Fuera el bisel, el filete con rombo de arriba y el rombo
de abajo; el `ul` pasa a `px-[22px] py-[14px]`. Mirado en dev a 1440, 2x.

### 2026-12-23 — El desplegable empata con la barra y se achica

Del chat de Sofía (22/12): «empatar el color de cuadro con el de arriba y
achicar lo más posible ese cuadrado».

- **Color**: fuera el velo oscuro del 35%, la sombra del texto y el
  `backdrop-filter`. Queda el degradé de la barra a secas. El empalme ya no
  depende de `background-attachment: fixed` (iOS/iPadOS no lo respeta): el
  `Header` escribe `--nav-w` y `--panel-x` al abrir (`alignPanel`). De paso,
  los ancestros vuelven a poder llevar `transform`.
- **Tamaño**: el ancho lo pone el contenido (`w-max`) en vez de 18rem fijos, y
  los renglones pasan de `py-[13px]` a `py-2`. Las escuadras, de 22 a 14px.
- El panel arranca en el canto de la barra (se metía 6px adentro). Los ítems con
  candado suben de 60% a 80% de opacidad.
- Medido en dev a 1440 y 1024, ES y EN. **Falta mirarlo en el iPad.**

Más tarde, la **entrega para la organización** (guía del panel, accesos, formatos
de diseño, chatbot) quedó en un solo HTML con índice, cargado en "Envío material"
y compartido por link. El Dashboard tiene el botón **«Guía y documentos»**, que
lo abre en otra pestaña: busca el material por id (`GUIDE_MATERIAL_ID` en
`admin/page.tsx`) y desaparece si dejan de compartirlo. Para actualizar la guía
se edita ese mismo material; si se borra y se sube otro, hay que cambiar el id.

### 2026-12-23 — Reunión con Sofía: azul pleno, todo editable, alineación e IA

- **Navbar, desplegables, drawer y footer en `#05125a` pleno** («el azul marino,
  el intensito»): fuera el degradé. Con un color plano ya no hay nada que empatar:
  se fueron `alignPanel`, `nav-dropdown-veil` y las escuadras de las esquinas.
  Los ítems del desplegable van a la izquierda. El copyright, en minúscula.
- **Todos los textos de la home y de /nosotros se editan en Multimedia**, incluidas
  las diez preguntas de la home (revierte la decisión del 28/09). Salieron de
  `messages/*.json`; el original vive en `site-content.ts` (`fallback` y
  `fallbackEn`) o en `home-faqs.ts`. Las frases doradas o en negrita son un slot
  aparte, separadas por comas (`src/lib/highlight.ts`).
- **El panel es copia fiel del sitio.** El inglés de Estela se veía vacío porque
  la página lo leía de `messages/en.json` y el panel no. Ahora la casilla English
  muestra lo que sale en `/en`, y avisa si es el castellano. Salieron del registro
  12 slots que ninguna página dibujaba (`home.promesas.*`, `home.atmos.text`,
  `home.voces.image`, `home.viajes.image`, `home.tecnologia.image`,
  `viajes.hero|about|banner.*`); filas y archivos siguen en la base.
- **Alineación por bloque de párrafos**: tipo de slot `choice` y keys `*.align`
  (`src/lib/text-align.ts`). Por defecto, la que ya tenía cada uno.
- **«Quiénes somos» ocupa una pantalla exacta** (la ventana menos el navbar) y
  **Propósito lleva marca de agua** como Nuestro enfoque, con los tres círculos
  (`SideSymbols`).
- **El asistente escribe y traduce textos del sitio**: `cambiar_texto_sitio` recibe
  hasta 20 cambios en español y/o inglés con una sola aprobación, y la tarjeta
  muestra el texto completo. `listar_textos_sitio` trae los dos idiomas.
- **Experiencias**: la entrada de `/viajes` ocupa una pantalla, en el azul del navbar, y
  los párrafos pasan de columnas de revista a una grilla (cada uno entero). Sus
  textos y alineación son slots `viajes.sesiones.*` y `viajes.retiros.*`. Una
  experiencia pasada queda con el botón apagado y sin link (su URL directa sigue
  abriendo). Con el filtro Sesiones o Retiros puesto, la tarjeta no repite el
  tipo; y toda la tarjeta va en la letra del título (Sorts Mill Goudy). En el detalle: portada de una pantalla, sin las píldoras de tipo y
  cupo, y la descripción sobre dorado (`GOLD`) en vez de crema.
- **Sin mirar en el navegador**: `/viajes`, el detalle y el panel piden sesión.
- **`/viajes` con Sesiones o Retiros**: aire extra abajo del texto
  (`has-data-intro-full`), sin mover el de arriba.
- **`/contenidos`**: sin «Ver la biblioteca» al pie de la portada, y la franja de los
  temas mide una pantalla. **Tardaba en abrir**: hacía las consultas en fila y no
  mostraba nada hasta el final. Ahora van en paralelo, el inglés se pide sólo en
  `/en`, la biblioteca llega por `Suspense` y `loading.tsx` responde al click.
- **Un tema del navbar abre directo en la biblioteca**, sin pasar por la portada
  (`LibraryScroll`, salto seco). Estando ya en la página, el desplegable cambia el
  filtro sin volver al servidor (`filterInPlace` en `Header`), también en `/viajes`.
- **Portada de `/contenidos` en el azul del navbar** (`onNavy` en `PageHero`): la foto se
  funde sobre `#05125a` y se van los velos oscuros. Las otras portadas no cambian.

### 2026-12-29 — Audios nuevos de preparación e integración, en dos idiomas

- La organización mandó cuatro grabaciones (WAV, 23-12) con sus guiones en Word.
  Comprimidas a AAC 96k y subidas a `site-assets/articles/audio/`; reemplazan a
  las del 09/12 en «Preparación para el viaje cósmico» e «Integración después
  del viaje». Los archivos viejos quedan en el bucket. Originales en
  `cosmic-eagle-material/audios-2026-12-29/`.
- Columna nueva `articles.audio_url_en`: en `/en` suena esa; si está vacía, la de
  `audio_url`. Campo en `/admin/contenidos`. El asistente de IA sigue cargando
  sólo `audio_url`.
- Los guiones no se cargaron como texto: el cuerpo de esos artículos es la guía
  escrita, que es otra cosa.

### 2026-12-29 — Testimonios, términos y políticas de reserva

- Testimonios de John y Marion en «Nuestros Viajeros», y el inglés de los tres
  nuevos (traducción nuestra, sin revisar por la organización).
- `/terminos` pasa a ser el texto de la organización: términos de participación
  más políticas de reserva y cancelación. Ya no es provisorio. Sin versión en
  inglés. El texto anterior y los Word quedan en
  `cosmic-eagle-material/legales-2026-12-29/`.

### 2026-12-29 — Pedidos de Sofía: asistente, testimonios, mailing

- **El asistente rechazaba textos largos** (tope de 4.000 caracteres por
  mensaje): ahora 40.000, con `maxOutputTokens` 32.000, 12 pasos y 300 s.
  Traduce texto pegado en el chat, redacta si se lo piden, y guarda el inglés de
  artículos, testimonios y FAQs (la tarjeta de aprobación lo muestra entero).
- **Testimonios del panel** ordenado como el sitio: Biblioteca (artículos de
  categoría `testimonios`), Experiencias (`sesiones`) y Archivo (`home` y
  `viajes`, guardados, sin botón de borrar).
- **El correo [2] se contradecía** («tienes tu lugar confirmado» y abajo «para
  reservar tu cupo falta el pago»): la apertura dice «fue aprobada». Cambia un
  texto de la organización, falta que Sofía lo vea.
- **Mailing**: explicación de cómo funcionan los moldes y las `{variables}`, y
  descarga en Word (`/admin/correos/word`, librería `docx`).
- **El mensaje del CRM** tiene versión en inglés opcional; la recibe quien
  postuló desde `/en`. El correo de recuperar contraseña sigue sólo en castellano.
- Los dos recordatorios previos al evento están **desactivados** en producción.

### 2026-12-29 — Link de Encuadrado desde Pagos, y en el correo de aprobación

- Sofía pidió cargar un link de Encuadrado por sesión o retiro. El campo ya
  existía (`trips.payment_url`, en el formulario de Experiencias desde el 02/09),
  pero buscan los cobros en **Pagos**: `/admin/pagos` ahora lista las
  experiencias sin terminar con su link (`TripPaymentLink`). Es el mismo dato,
  sin migración.
- **El correo [2] no lo llevaba**: ahora va como «Pagar con tarjeta», antes de
  las transferencias, en el idioma de la persona.
- El pago se sigue confirmando a mano con el comprobante: Encuadrado no avisa.
- **Sin probar en el navegador** el guardado desde Pagos ni el correo con link:
  al 29/12 no había ninguna experiencia con link cargado.
- La banda de testimonios de Experiencias ocupa una pantalla (medida en local a
  1440×800 y 390×844).

**Pendientes del 29/12:** que todas las notificaciones del panel lleguen por
correo a booking@ (hoy sólo comprobantes y encuestas; el resto queda en la
campanita), y Mailing, que la organización sigue encontrando poco claro.

## 30/12/2026 — Los correos del protocolo de Sofía (16 de 28)

Sofía mandó el protocolo maestro ES/EN y pidió incorporarlo antes de lanzar.
Entraron los que tienen un momento de envío en la app (01–12, 14, 15, 16, 20);
el resto necesita funciones que no existen. Textos literales, con el inglés
ahora junto al castellano en `templates.ts` (se borró `templates-en.ts`).

Decisiones: se omite `{payment_schedule}` en 05 (la app no tiene plan de cuotas
con fechas, y el texto viejo decía 10 días cuando el cron usa 15); la
invitación sin cargo conserva su texto propio porque el protocolo no la cubre;
el 11 conserva los bloques de dirección/horario/lista en vez de la frase con
zona horaria, que no se guarda; el 20 sale al firmar el consentimiento.

## 30/12/2026 — Auditoría antes de operar

- **Agujero cerrado:** cualquier usuario podía insertar por la API una solicitud
  ya `approved` y `paid` (la policy sólo miraba el dueño). Trigger
  `applications_force_initial_state`, aplicado en producción y probado en una
  transacción revertida.
- `markPayment` y `reviewApplication` no mandan correo si la fila no se escribió.
- booking@ recibe ahora postulación nueva y formulario de salud (sin datos de
  salud), además del comprobante.
- Reserva: **manda el monto que ellas cargan al crear la experiencia**, aunque
  los términos publicados digan 25% (decidido el 30/12; no es un pendiente).
- Abierto: el medio «Encuadrado» apunta a `/cuenta/vitrina`.

## 30/12/2026 — Punta a punta: faltaban correos

El recorrido contra lo desplegado pasó, pero sólo llegaron 3 de 5. El
postulante **no puede leer `applications`** (0 filas, sin error): no salían el
16, el 20 ni los avisos a booking@ (el del comprobante, desde que existe).
Arreglo: función `my_application_contact` + un reintento ante el límite de
Resend. **Moraleja: que el test pase no dice que los correos salieron.**

## 30/12/2026 — Botón «Informar mi transferencia»

Pedido por la organización para enterarse al instante: avisa a booking@ y a la
campanita sin adjuntar nada (`notify_transfer`, máximo uno cada 12 horas). No
toca `payment_status`. Los textos son nuestros, falta que Sofía los revise.

## 30/12/2026 — Salida oficial

El sitio quedó público. El botón fallaba: `upsert` actualiza también `key` y
`site_content` sólo da UPDATE sobre `value`. La salida se activó escribiendo la
fila a mano; el botón se corrigió para insertar o actualizar `value`.

## 30/12/2026 — Vuelta a construcción para que publiquen ellas

La organización quiere apretar el botón de salida: se puso `site_launched` en
`false` a mano. El dominio vuelve a la pantalla de construcción; se publica desde
`/admin` → «Activar salida oficial». Ojo: en construcción `/cuenta` del dominio
está tapada, así que sin sesión abierta se entra por
`cosmic-eagle.vercel.app/admin` (mismo botón, misma base).

## 2026-12-30 — La imagen al compartir el link

La organización mandó el logo sobre azul (`docs/entregas/2026-12-30-imagen-compartir/`).
Sale recortada a 1200×630 en `public/img/compartir.jpg` (JPG a propósito, no WebP:
es para las apps de mensajería) desde el `openGraph` del layout de `[locale]`. La
portada de un artículo la sigue reemplazando; sin portada ya no la borra.

## 2026-12-31 — «Mini detalles» de Sofía

Entrega: `docs/entregas/2026-12-30-mini-detalles/`.

- **El ojo de la contraseña existía**; el autocompletado del teléfono pintaba el
  campo casi blanco y no se veía. Ahora tiene fondo azul propio.
- **Retiros** quedó en los tres primeros párrafos. La captura era ambigua (la
  cruz empezaba sobre el tercero). Con el resto se fueron el texto de la
  medicina, qué incluye el valor, el plazo de pago y la integración (están en git).
- **Testimonios**: el visor pasa también deslizando con el dedo (así se
  interpretó «hacer scroll»); el tema Testimonios de la biblioteca se ve sin
  portada (`HideOnTopic`); John, Marion y Cristóbal entraron como artículos con
  el texto de la tabla `testimonials`.
- **Portadas propias**: vuelve el campo «Portada» del panel, opcional. Sin foto
  propia sigue la de la categoría (revierte en parte lo del 29/10). El link
  compartido sigue mostrando la de la categoría. Faltan las fotos.
- **Preguntas de la home** sin título ni bajada; sus slots salieron del panel.
