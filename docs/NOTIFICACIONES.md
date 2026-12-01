# Avisos: mail a la persona + casilla interna del panel

Fecha: 2026-08-18. Dos cosas que se hicieron juntas porque son la misma pregunta
—"¿quién se entera de qué?"— vista desde los dos lados del mostrador.

## 1. El mail de aprobación (afuera)

`reviewApplication` (`src/app/admin/solicitudes/actions.ts`) manda el mail cuando
el admin aprieta **Aprobar**. Antes no mandaba nada: el estado cambiaba en la base
y la persona se enteraba sólo si entraba a `/cuenta` a mirar.

Detalles que no son casuales:

- **Sólo en la transición a `approved`.** La solicitud se lee *antes* del update
  para conocer el estado anterior. Un segundo click sobre una solicitud ya
  aprobada no vuelve a escribirle a la persona.
- **Sólo al aprobar.** Rechazar y expirar no mandan mail: un rechazo por datos de
  salud merece una conversación, no un correo automático. Si alguna vez se quiere,
  el template va aparte.
- **El mail sale después del update.** Si Resend falla, la aprobación ya está
  hecha. `sendEmail` nunca lanza (ver `docs/EMAIL.md`).
- **Se manda al `email` del formulario**, no al de la cuenta: es el que la persona
  escribió para este viaje.
- Va sólo el primer nombre. "Hola María Fernanda Gómez" suena a carta del banco.

**Sigue sin salir hasta que esté el DNS.** Sin `RESEND_API_KEY`, `sendEmail`
devuelve `not_configured` — y eso ahora **queda registrado en la casilla interna**
como "no se pudo avisar", así que el aviso no se pierde en los logs.

## 2. La casilla interna del panel (adentro)

Campanita en el nav del admin con el contador de sin leer, y
`/admin/notificaciones` con el listado. Migración
`20260818130000_admin_notifications.sql`.

Sale del paso 4 del flujo de Sofía (`docs/FLUJO_INSCRIPCION.md`): "el sistema debe
generar un aviso interno para revisión" cuando hay respuestas de salud
afirmativas.

Tres tipos de aviso (`admin_notification_kind`):

| Tipo | Cuándo | Quién lo escribe |
|---|---|---|
| `application_new` | Llegó una solicitud, o se completó un formulario de salud, sin banderas | Trigger en Postgres |
| `application_health_flag` | Lo mismo, pero declarando algo a revisar | Trigger en Postgres |
| `email_failed` | Un mail de la app no salió | El código, al fallar el envío |

Decisiones:

- **Los avisos de solicitud los escribe un trigger, no el server action.** Quien
  inserta la solicitud es el postulante, que no es admin y no puede escribir en
  `admin_notifications`. El trigger es `security definer` justamente para eso, y
  además garantiza que el aviso exista pase por donde pase el insert (form, seed,
  SQL a mano).
- **Hay DOS momentos que avisar, no uno** (desde el modelo de dos etapas del
  2026-08-19). `private.notify_new_application` dispara con el filtro corto, que es
  lo que Estela revisa; `private.notify_health_form` dispara cuando llega el
  formulario extenso, que es **posterior a aprobar y pagar**. El segundo es el
  aviso más importante cuando marca algo: la persona ya está adentro del viaje.
- **La regla de "requiere revisión manual" está escrita dos veces**: en los
  triggers (SQL) y en el detalle de la solicitud (`needsManualReview`, React). Al
  revisar sólo se conocen las tres del filtro (`serious_illness ||
  mental_health_treatment || current_medication`); `health_condition ||
  substance_use || trauma` llega recién con el formulario extenso. Si cambia una,
  cambia la otra — están comentadas cruzadas. No se unificó porque una corre en
  Postgres y la otra en el browser.
- **Marcar no es rechazar.** Sofía confirmó el 19/08/2026 que el encuadre del
  filtro es informativo: *"nada de lo que nos cuentes cierra la puerta de
  entrada"*. Una solicitud marcada sube al tope de la casilla y nada más; sigue
  siendo Estela la que decide, y no hay ningún camino que rechace solo.
- **Leído es global, no por admin.** Una sola columna `read_at`/`read_by`. Con dos
  o tres personas mirando la misma casilla alcanza; si aparecen admins con
  alcances distintos, esto pasa a ser `admin_notification_reads (notification_id,
  user_id)`.
- **El contador vive en el layout del admin** y baja como prop a `AdminNav`, que
  es cliente. Por eso los actions llaman `revalidatePath("/admin", "layout")` y no
  sólo la página: si no, la campanita se queda con el número viejo.
- **RLS: sólo admin, en todas las operaciones.** El cuerpo del aviso cita qué
  declaró la persona, así que es dato sensible. Verificado con `set role`: `anon`
  y un usuario logueado no admin ven cero filas.
- **Grants por columna**: el admin sólo puede escribir `read_at` y `read_by`. El
  `revoke` a nivel tabla va primero, si no el grant por columna no hace nada (el
  bug de `20260731210000`).
- Borrar una solicitud borra sus avisos (`on delete cascade`). Verificado.

## Lo que NO hace

- **No hay tiempo real.** El contador se actualiza al navegar o al revalidar, no
  solo. Con el volumen de Cosmic Eagle no hace falta un canal de Realtime.
- **No manda mail al admin por solicitud nueva.** Ese aviso vive en el panel.
  La excepción es el **comprobante de pago** (26/11, ver abajo).
- **No avisa el pago.** `payment_status` lo marca el admin a mano desde el detalle
  de la solicitud, así que no hay nada que avisarle: es él quien lo carga. Cuando
  haya pasarela, el webhook sí va a necesitar su aviso.
- **No avisa nada más**: consentimiento y material de integración no existen
  todavía, así que no hay avisos para ellos.

## 3. Comprobante de pago: campanita + mail a la org (26/11/2026)

Pedido de la organización: que cuando alguien sube el comprobante de su pago se
entere también por mail, y que en el panel no se pierda el seguimiento.

- **Mail** `ComprobanteRecibido` (`src/emails/`), lo manda `uploadPaymentProof`
  después del insert. Va a `ORG_NOTIFY_EMAIL` (coma para varias casillas; por
  defecto `booking@cosmiceaglejourney.com`), **no** a los admins de `profiles`:
  quien corre la acción es el postulante y por RLS no puede leerlos. Lleva
  nombre, mail, viaje, estado y montos, la nota, y un botón a la solicitud.
  **No lleva el archivo ni un link a él**: el bucket es privado y un mail se reenvía.
  Si falla queda en los logs, no en la campanita (el postulante no puede
  escribir en `admin_notifications`); el aviso del panel existe igual por el trigger.
- **Panel**: la campanita ya existía (trigger `notify_payment_proof`). Se corrigió
  la regla de "Requiere acción → Confirmar pago" (`buildContacts`): antes sólo
  contaba solicitudes en `pending`, así que **el comprobante del saldo de alguien
  con la seña pagada no aparecía**. Ahora cuenta cualquier comprobante posterior
  a `paid_at` en `pending` o `deposit_paid`.
