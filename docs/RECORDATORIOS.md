# Recordatorios antes del evento

Pedido de la organización (01/12/2026): que la plataforma avise a la gente 10 y
luego 2 días antes de su viaje o sesión, con el mensaje y los días configurables
desde el panel.

## Cómo funciona

- **Panel:** `/admin/recordatorios` (menú Comunicación). Dos casillas; cada una
  tiene *activo*, *días antes*, asunto y mensaje en español, y opcionalmente la
  versión en inglés. «Enviarme una prueba» manda el correo con datos de ejemplo
  al admin que lo pide.
- **Datos:** tabla `event_reminders` (una fila por casilla, sólo se editan; el
  admin tiene UPDATE por columnas). Por defecto: casilla 1 = 10 días, casilla 2
  = 2 días. Los textos de fábrica son un punto de partida neutro, no copy de la
  organización.
- **Envío:** el cron diario (`/api/cron/emails`, 13:00 UTC) los evalúa en
  `dueEmails()` (`src/lib/email/scheduled.ts`), **primero** de todas las reglas.
  A toda solicitud `approved` cuyo evento no empezó. `scheduled_email_log` con
  `kind = event_reminder_1 | event_reminder_2` evita remandar.
- **Ventana de dos días** (`reminderDue`): con 10 días sale a 10 o a 9 antes. El
  cron manda un solo correo por persona y por corrida, así que si otro le gana
  el día el recordatorio sale al siguiente. Quien es aprobada tarde (por ej. a 5
  días) no recibe el de 10, sólo el que le toca.
- **Idioma:** no se guarda el idioma de cada persona; el correo lleva el español
  y, si está cargado, el inglés debajo.
- **Variables:** `{nombre}`, `{viaje}`, `{fechas}`, `{dias}` (los días reales que
  faltan ese día). El guardado rechaza variables que no existen.

## Migraciones (aplicadas en Supabase el 01/12/2026)

`20261201120000_event_reminder_kinds.sql` (los valores del enum, solos: no se
pueden usar en la misma transacción) y `20261201120100_event_reminders.sql`
(tabla, RLS, grants y los dos textos de fábrica) y `20261201120200_event_reminders_revoke_extra_grants.sql` (los privilegios por defecto de Supabase dejaban TRUNCATE a `authenticated`; la RLS no lo frena).

## Pendiente de decidir con la organización

- Si el recordatorio también debe llegar a quien **todavía no pagó** (hoy sí:
  alcanza con estar aprobada).
- Los textos definitivos de los dos mensajes.
