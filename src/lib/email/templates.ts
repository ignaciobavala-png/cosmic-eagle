import { Fragment, createElement, type ReactNode } from "react";

/**
 * Registro de los textos editables de los correos (editor de /admin/correos).
 *
 * **Qué se edita y qué no.** Se editan los *textos*: asunto, título, párrafos y
 * etiquetas de botón. El marco (paleta, tipografías, tablas con `bgcolor`), el
 * saludo, la lógica de qué párrafo aparece en cada caso y los datos de pago
 * siguen en el código: un correo no se puede "romper" desde el panel.
 *
 * Los textos son los de la organización, literales, en castellano e inglés
 * («Automated Email Protocol» v1.0 del 29/12,
 * docs/entregas/2026-12-30-emails/). `code` es su numeración.
 *
 * **El texto de acá es el valor por defecto.** Si una persona edita un campo,
 * se guarda en `email_templates` y pisa al original; si lo restaura, se borra la
 * fila y vuelve el de acá. Sin filas, los correos salen exactamente como antes.
 *
 * Marcado de un campo: `{variable}` se reemplaza por el dato real y `**texto**`
 * va en negrita. Una variable vacía se lleva con ella los paréntesis que la
 * rodean (`({fechas})` desaparece si el viaje no tiene fechas).
 *
 * Este archivo es puro (sin `server-only`): lo leen las plantillas, el cron y el
 * editor del panel, que es un componente de cliente.
 */

export type CopyField = {
  key: string;
  label: string;
  /** Cuándo se usa este texto, si el correo tiene variantes. */
  hint?: string;
  /** Un párrafo largo (textarea) en vez de una línea. */
  multiline?: boolean;
  default: string;
  /**
   * El texto de fábrica en inglés. Lo editado en la pestaña castellana no se
   * aplica al inglés: sin `defaultEn` el correo en inglés usa `default`.
   */
  defaultEn?: string;
};

export type TemplateVar = { name: string; label: string; sample: string };

export type TemplateDef = {
  key: string;
  /** Código del documento de Sofía (docs/COMUNICACIONES.md). */
  code: string;
  label: string;
  /** Qué lo dispara. */
  when: string;
  vars: TemplateVar[];
  fields: CopyField[];
};

const V = {
  nombre: { name: "nombre", label: "Primer nombre de la persona", sample: "Camila" },
  viaje: { name: "viaje", label: "Nombre del viaje o sesión", sample: "Sesión en Santiago" },
  fechas: { name: "fechas", label: "Fechas (vacía si no hay)", sample: "5 de septiembre de 2026" },
} satisfies Record<string, TemplateVar>;

export const EMAIL_TEMPLATES: TemplateDef[] = [
  {
    key: "recibida",
    code: "[01]",
    label: "Postulación recibida",
    when: "Apenas la persona envía el filtro corto.",
    vars: [V.nombre, V.viaje, V.fechas],
    fields: [
      {
        key: "subject",
        label: "Asunto",
        default: "Postulación recibida — {viaje}",
        defaultEn: "Application received — {viaje}",
      },
      {
        key: "preview",
        label: "Vista previa en la bandeja",
        hint: "Lo que se lee junto al asunto antes de abrir el correo.",
        default: "Postulación recibida — {viaje}",
        defaultEn: "Application received — {viaje}",
      },
      {
        key: "title",
        label: "Título",
        default: "Postulación recibida",
        defaultEn: "Application received",
      },
      {
        key: "p1",
        label: "Párrafo",
        multiline: true,
        default: "Hemos recibido tu postulación para {viaje} ({fechas}). La solicitud está en revisión. Te informaremos por correo cuando haya una decisión.",
        defaultEn: "We have received your application for {viaje} ({fechas}). Your application is under review. We will email you once a decision has been made.",
      },
      {
        key: "button",
        label: "Botón",
        default: "Ver estado de postulación",
        defaultEn: "View application status",
      },
    ],
  },
  {
    key: "aprobada",
    code: "[02]",
    label: "Postulación aprobada",
    when: "Cuando se aprueba la solicitud. Los datos bancarios no van en el correo: se ven en la cuenta.",
    vars: [V.nombre, V.viaje, V.fechas, { name: "total", label: "Valor total", sample: "USD 350" }, { name: "exigible", label: "Importe exigible (reserva o total)", sample: "USD 175" }, { name: "sena", label: "Reserva (sólo si el viaje la admite)", sample: "USD 175" }],
    fields: [
      {
        key: "subject",
        label: "Asunto",
        default: "Postulación aprobada — {viaje}",
        defaultEn: "Application approved — {viaje}",
      },
      {
        key: "preview",
        label: "Vista previa en la bandeja",
        hint: "Lo que se lee junto al asunto antes de abrir el correo.",
        default: "Postulación aprobada — {viaje}",
        defaultEn: "Application approved — {viaje}",
      },
      {
        key: "title",
        label: "Título",
        default: "Postulación aprobada",
        defaultEn: "Application approved",
      },
      {
        key: "intro",
        label: "Apertura",
        multiline: true,
        default: "Tu postulación para {viaje} ({fechas}) ha sido aprobada. Para reservar tu cupo, revisa y acepta las condiciones y realiza el pago correspondiente.",
        defaultEn: "Your application for {viaje} ({fechas}) has been approved. To reserve your place, review and accept the terms and make the required payment.",
      },
      {
        key: "price",
        label: "Importes",
        multiline: true,
        default: "Valor total: {total}. Importe exigible: {exigible}.",
        defaultEn: "Total price: {total}. Amount due: {exigible}.",
      },
      {
        key: "price_deposit",
        label: "Plan de pago, con reserva",
        hint: "Sólo cuando el viaje admite reserva.",
        multiline: true,
        default: "Puedes hacerlo con una reserva de **{sena}**, o pagar el total de **{total}**.",
        defaultEn: "You can do so with a deposit of **{sena}**, or pay the full amount of **{total}**.",
      },
      {
        key: "methods",
        label: "Medios de pago",
        multiline: true,
        default: "Puedes consultar las modalidades y monedas de pago disponibles en tu cuenta. Si realizas una transferencia, sube el comprobante desde allí. El cupo queda sujeto a disponibilidad hasta la validación de la reserva.",
        defaultEn: "Available payment methods and currencies are listed in your account. If paying by bank transfer, upload your receipt there. Your place remains subject to availability until the reservation is validated.",
      },
      {
        key: "pay_link",
        label: "Link de tarjeta (etiqueta)",
        hint: "Sólo si la experiencia tiene link de Encuadrado.",
        default: "Pagar con tarjeta",
        defaultEn: "Pay by card",
      },
      {
        key: "button",
        label: "Botón",
        default: "Revisar condiciones y pagar",
        defaultEn: "Review terms and pay",
      },
    ],
  },
  {
    key: "conversemos",
    code: "[03]",
    label: "Entrevista requerida",
    when: "Cuando la solicitud se marca como «conversemos».",
    vars: [V.nombre, V.viaje],
    fields: [
      {
        key: "subject",
        label: "Asunto",
        default: "Información adicional requerida — {viaje}",
        defaultEn: "Additional information required — {viaje}",
      },
      {
        key: "preview",
        label: "Vista previa en la bandeja",
        hint: "Lo que se lee junto al asunto antes de abrir el correo.",
        default: "Información adicional requerida — {viaje}",
        defaultEn: "Additional information required — {viaje}",
      },
      {
        key: "title",
        label: "Título",
        default: "Información adicional requerida",
        defaultEn: "Additional information required",
      },
      {
        key: "p1",
        label: "Párrafo",
        multiline: true,
        default: "Para continuar con la evaluación de tu postulación a {viaje}, necesitamos realizar una breve conversación. El equipo se pondrá en contacto contigo para coordinarla. Tu solicitud continúa en revisión.",
        defaultEn: "To continue reviewing your application for {viaje}, we need to arrange a brief conversation. Our team will contact you to coordinate it. Your application remains under review.",
      },
      {
        key: "button",
        label: "Botón",
        default: "Ver postulación",
        defaultEn: "View application",
      },
    ],
  },
  {
    key: "rechazada",
    code: "[04]",
    label: "Postulación no aprobada",
    when: "Cuando se rechaza la solicitud.",
    vars: [V.nombre, V.viaje],
    fields: [
      {
        key: "subject",
        label: "Asunto",
        default: "Resultado de postulación — {viaje}",
        defaultEn: "Application outcome — {viaje}",
      },
      {
        key: "preview",
        label: "Vista previa en la bandeja",
        hint: "Lo que se lee junto al asunto antes de abrir el correo.",
        default: "Resultado de postulación — {viaje}",
        defaultEn: "Application outcome — {viaje}",
      },
      {
        key: "title",
        label: "Título",
        default: "Resultado de postulación",
        defaultEn: "Application outcome",
      },
      {
        key: "p1",
        label: "Párrafo",
        multiline: true,
        default: "Tras revisar tu postulación para {viaje}, no podremos aprobar tu participación en esta ocasión. Si necesitas información adicional, puedes contactar al equipo a través del canal de atención.",
        defaultEn: "After reviewing your application for {viaje}, we are unable to approve your participation on this occasion. If you need further information, please contact our team through the support channel.",
      },
      {
        key: "button",
        label: "Botón",
        default: "Contactar al equipo",
        defaultEn: "Contact the team",
      },
    ],
  },
  {
    key: "pago",
    code: "[05–07]",
    label: "Pago validado",
    when: "Cuando se registra un pago (o se marca sin cargo).",
    vars: [V.nombre, V.viaje, V.fechas, { name: "monto", label: "Pago recibido", sample: "USD 175" }, { name: "abonado", label: "Total abonado", sample: "USD 350" }, { name: "saldo", label: "Saldo pendiente", sample: "USD 0" }, { name: "total", label: "Valor total", sample: "USD 350" }],
    fields: [
      {
        key: "subject_sena",
        label: "Asunto · con reserva",
        hint: "05: pagó la reserva y queda saldo.",
        default: "Reserva confirmada — {viaje}",
        defaultEn: "Reservation confirmed — {viaje}",
      },
      {
        key: "preview_sena",
        label: "Vista previa · con reserva",
        default: "Reserva confirmada — {viaje}",
        defaultEn: "Reservation confirmed — {viaje}",
      },
      {
        key: "title_sena",
        label: "Título · con reserva",
        default: "Reserva confirmada",
        defaultEn: "Reservation confirmed",
      },
      {
        key: "subject_pagado",
        label: "Asunto · pago total",
        hint: "06: pagó el total de una vez.",
        default: "Pago total confirmado — {viaje}",
        defaultEn: "Full payment confirmed — {viaje}",
      },
      {
        key: "preview_pagado",
        label: "Vista previa · pago total",
        default: "Pago total confirmado — {viaje}",
        defaultEn: "Full payment confirmed — {viaje}",
      },
      {
        key: "title_pagado",
        label: "Título · pago total",
        default: "Pago total confirmado",
        defaultEn: "Full payment confirmed",
      },
      {
        key: "subject_completo",
        label: "Asunto · saldo pagado",
        hint: "07: venía de la reserva y completó el saldo.",
        default: "Saldo pagado — {viaje}",
        defaultEn: "Balance paid — {viaje}",
      },
      {
        key: "preview_completo",
        label: "Vista previa · saldo pagado",
        default: "Saldo pagado — {viaje}",
        defaultEn: "Balance paid — {viaje}",
      },
      {
        key: "title_completo",
        label: "Título · saldo pagado",
        default: "Saldo pagado",
        defaultEn: "Balance paid",
      },
      {
        key: "subject_sin_cargo",
        label: "Asunto · sin cargo",
        hint: "Invitación o cupón.",
        default: "Tu cupo en {viaje} está reservado",
        defaultEn: "Your place in {viaje} is reserved",
      },
      {
        key: "title_sin_cargo",
        label: "Título · sin cargo",
        default: "Tu cupo está reservado",
        defaultEn: "Your place is reserved",
      },
      {
        key: "body_sena",
        label: "Cuerpo · con reserva",
        multiline: true,
        default: "Hemos validado tu pago para {viaje} ({fechas}). Tu cupo está reservado.",
        defaultEn: "We have validated your payment for {viaje} ({fechas}). Your place is reserved.",
      },
      {
        key: "body_pagado",
        label: "Cuerpo · pago total",
        multiline: true,
        default: "Hemos validado el pago completo de {total} para {viaje} ({fechas}). Tu cupo está reservado y no tienes pagos pendientes.",
        defaultEn: "We have validated your full payment of {total} for {viaje} ({fechas}). Your place is reserved and no further payments are due.",
      },
      {
        key: "body_completo",
        label: "Cuerpo · saldo pagado",
        multiline: true,
        default: "Hemos validado tu último pago para {viaje} ({fechas}).",
        defaultEn: "We have validated your latest payment for {viaje} ({fechas}).",
      },
      {
        key: "body_sin_cargo",
        label: "Cuerpo · sin cargo",
        multiline: true,
        default: "Tu lugar en **{viaje}** ({fechas}) quedó confirmado sin cargo.",
        defaultEn: "Your place in **{viaje}** ({fechas}) has been confirmed at no charge.",
      },
      {
        key: "amounts",
        label: "Importes",
        hint: "Con reserva y saldo pagado.",
        multiline: true,
        default: "Pago recibido: {monto}. Total abonado: {abonado}. Saldo: {saldo}.",
        defaultEn: "Payment received: {monto}. Total paid: {abonado}. Outstanding balance: {saldo}.",
      },
      {
        key: "next_sena",
        label: "Cierre · con reserva",
        multiline: true,
        default: "Consulta los requisitos pendientes y las próximas fechas de pago en tu cuenta.",
        defaultEn: "Check outstanding requirements and upcoming payment dates in your account.",
      },
      {
        key: "next_pagado",
        label: "Cierre · pago total y sin cargo",
        default: "Revisa en tu cuenta si quedan requisitos de inscripción por completar.",
        defaultEn: "Check your account for any outstanding registration requirements.",
      },
      {
        key: "next_completo",
        label: "Cierre · saldo pagado",
        multiline: true,
        default: "Puedes consultar el estado de tu inscripción y los requisitos pendientes en tu cuenta.",
        defaultEn: "You can check your registration status and any outstanding requirements in your account.",
      },
      {
        key: "button_sena",
        label: "Botón · con reserva",
        default: "Ver reserva y pagos",
        defaultEn: "View reservation and payments",
      },
      {
        key: "button",
        label: "Botón · resto",
        default: "Ver inscripción",
        defaultEn: "View registration",
      },
      {
        key: "calendario",
        label: "Agregar al calendario",
        hint: "Va antes de los dos links.",
        default: "Agéndalo en tu calendario:",
        defaultEn: "Add it to your calendar:",
      },
      {
        key: "calendario_google",
        label: "Link · Google Calendar",
        default: "Google Calendar",
        defaultEn: "Google Calendar",
      },
      {
        key: "calendario_ics",
        label: "Link · Apple / Outlook",
        default: "Apple / Outlook / otro calendario",
        defaultEn: "Apple / Outlook / other calendar",
      },
    ],
  },
  {
    key: "saldo",
    code: "[08]",
    label: "Recordatorio de cuota",
    when: "Automático (cron diario): se acerca la fecha y quedó un saldo pendiente.",
    vars: [V.nombre, V.viaje, V.fechas, { name: "saldo", label: "Saldo pendiente", sample: "USD 175" }, { name: "fechaLimite", label: "Fecha límite", sample: "22 de agosto" }],
    fields: [
      {
        key: "subject",
        label: "Asunto",
        default: "Recordatorio de pago — {viaje}",
        defaultEn: "Payment reminder — {viaje}",
      },
      {
        key: "preview",
        label: "Vista previa en la bandeja",
        hint: "Lo que se lee junto al asunto antes de abrir el correo.",
        default: "Recordatorio de pago — {viaje}",
        defaultEn: "Payment reminder — {viaje}",
      },
      {
        key: "title",
        label: "Título",
        default: "Recordatorio de pago",
        defaultEn: "Payment reminder",
      },
      {
        key: "deadline",
        label: "Vencimiento · con fecha",
        multiline: true,
        default: "Tu próximo pago para {viaje} vence el {fechaLimite}.",
        defaultEn: "Your next payment for {viaje} is due on {fechaLimite}.",
      },
      {
        key: "no_deadline",
        label: "Vencimiento · sin fecha",
        hint: "Cuando el corte ya pasó: no se nombra ninguna fecha.",
        multiline: true,
        default: "Puedes completar tu pago para {viaje} antes de la experiencia, directamente desde tu cuenta.",
        defaultEn: "You can complete your payment for {viaje} before the experience, directly from your account.",
      },
      {
        key: "amounts",
        label: "Importes",
        multiline: true,
        default: "Importe pendiente de esta cuota: {saldo}. Saldo total: {saldo}.",
        defaultEn: "Outstanding installment amount: {saldo}. Total outstanding balance: {saldo}.",
      },
      {
        key: "p2",
        label: "Párrafo",
        multiline: true,
        default: "Si ya realizaste el pago, sube el comprobante desde tu cuenta. Si necesitas solicitar otro plazo, contacta al equipo antes del vencimiento.",
        defaultEn: "If you have already paid, upload your receipt through your account. If you need to request a different deadline, contact the team before the due date.",
      },
      {
        key: "button",
        label: "Botón",
        default: "Ver cuota pendiente",
        defaultEn: "View payment due",
      },
    ],
  },
  {
    key: "formularios",
    code: "[09–10]",
    label: "Documentación pendiente",
    when: "Automático (cron diario): pagó pero falta el formulario de salud o el consentimiento.",
    vars: [V.nombre, V.viaje, { name: "pendientes", label: "Lo que falta", sample: "el formulario de salud y el consentimiento informado" }],
    fields: [
      {
        key: "subject",
        label: "Asunto",
        default: "Documentación pendiente — {viaje}",
        defaultEn: "Outstanding documents — {viaje}",
      },
      {
        key: "preview",
        label: "Vista previa en la bandeja",
        hint: "Lo que se lee junto al asunto antes de abrir el correo.",
        default: "Documentación pendiente — {viaje}",
        defaultEn: "Outstanding documents — {viaje}",
      },
      {
        key: "title",
        label: "Título",
        default: "Documentación pendiente",
        defaultEn: "Outstanding documents",
      },
      {
        key: "p1",
        label: "Documentación · párrafo 1",
        multiline: true,
        default: "Para completar los requisitos de tu inscripción a {viaje}, necesitamos que completes lo siguiente: {pendientes}.",
        defaultEn: "To complete the registration requirements for {viaje}, please complete the following: {pendientes}.",
      },
      {
        key: "p2",
        label: "Documentación · párrafo 2",
        multiline: true,
        default: "Accede a tu cuenta para completar los formularios y revisar los documentos correspondientes.",
        defaultEn: "Access your account to complete the forms and review the relevant documents.",
      },
      {
        key: "button",
        label: "Botón",
        default: "Completar documentación",
        defaultEn: "Complete documents",
      },
      {
        key: "subject_consent",
        label: "Consentimiento · asunto",
        hint: "10: cuando sólo falta la firma.",
        default: "Consentimiento informado pendiente — {viaje}",
        defaultEn: "Informed consent pending — {viaje}",
      },
      {
        key: "title_consent",
        label: "Consentimiento · título",
        default: "Consentimiento informado pendiente",
        defaultEn: "Informed consent pending",
      },
      {
        key: "consent_1",
        label: "Consentimiento · párrafo",
        multiline: true,
        default: "El consentimiento informado para {viaje} está pendiente de firma. Lee el documento y, si estás de acuerdo, fírmalo desde tu cuenta. Si tienes dudas, contacta al equipo antes de firmar.",
        defaultEn: "Your informed consent for {viaje} is awaiting signature. Read the document and, if you agree, sign it through your account. If you have questions, contact the team before signing.",
      },
      {
        key: "button_consent",
        label: "Consentimiento · botón",
        default: "Revisar consentimiento",
        defaultEn: "Review informed consent",
      },
    ],
  },
  {
    key: "datos",
    code: "[11]",
    label: "Información logística",
    when: "Automático (cron diario): unos días antes del viaje, si tiene dirección o lista cargada.",
    vars: [V.nombre, V.viaje],
    fields: [
      {
        key: "subject",
        label: "Asunto",
        default: "Información de llegada — {viaje}",
        defaultEn: "Arrival information — {viaje}",
      },
      {
        key: "preview",
        label: "Vista previa en la bandeja",
        hint: "Lo que se lee junto al asunto antes de abrir el correo.",
        default: "Información de llegada — {viaje}",
        defaultEn: "Arrival information — {viaje}",
      },
      {
        key: "title",
        label: "Título",
        default: "Información de llegada",
        defaultEn: "Arrival information",
      },
      {
        key: "intro",
        label: "Apertura",
        multiline: true,
        default: "Ya está disponible la información logística de {viaje}.",
        defaultEn: "Arrival information for {viaje} is now available.",
      },
      {
        key: "outro",
        label: "Cierre",
        multiline: true,
        default: "Consulta en tu cuenta la dirección, los elementos que debes llevar y las instrucciones aplicables de traslado y alojamiento.",
        defaultEn: "Check your account for the address, what to bring, and any applicable transfer and accommodation instructions.",
      },
      {
        key: "button",
        label: "Botón",
        default: "Ver información logística",
        defaultEn: "View arrival details",
      },
    ],
  },
  {
    key: "encuesta",
    code: "[12]",
    label: "Encuesta de evaluación",
    when: "Automático (cron diario): unos días después de terminada la experiencia, a quien tenía el cupo reservado.",
    vars: [V.nombre, V.viaje],
    fields: [
      {
        key: "subject",
        label: "Asunto",
        default: "Encuesta de evaluación — {viaje}",
        defaultEn: "Feedback survey — {viaje}",
      },
      {
        key: "preview",
        label: "Vista previa en la bandeja",
        hint: "Lo que se lee junto al asunto antes de abrir el correo.",
        default: "Encuesta de evaluación — {viaje}",
        defaultEn: "Feedback survey — {viaje}",
      },
      {
        key: "title",
        label: "Título",
        default: "Encuesta de evaluación",
        defaultEn: "Feedback survey",
      },
      {
        key: "p1",
        label: "Párrafo",
        multiline: true,
        default: "Gracias por participar en {viaje}. Te invitamos a responder una breve encuesta para ayudarnos a mejorar la organización y la atención. Tu respuesta es voluntaria.",
        defaultEn: "Thank you for taking part in {viaje}. We invite you to complete a brief survey to help us improve our organization and service. Your response is voluntary.",
      },
      {
        key: "button",
        label: "Botón",
        default: "Responder encuesta",
        defaultEn: "Complete survey",
      },
    ],
  },
  {
    key: "comprobante",
    code: "[16]",
    label: "Comprobante recibido",
    when: "Apenas la persona sube un comprobante de pago.",
    vars: [V.nombre, V.viaje],
    fields: [
      {
        key: "subject",
        label: "Asunto",
        default: "Comprobante de pago recibido — {viaje}",
        defaultEn: "Payment receipt received — {viaje}",
      },
      {
        key: "preview",
        label: "Vista previa en la bandeja",
        hint: "Lo que se lee junto al asunto antes de abrir el correo.",
        default: "Comprobante de pago recibido — {viaje}",
        defaultEn: "Payment receipt received — {viaje}",
      },
      {
        key: "title",
        label: "Título",
        default: "Comprobante de pago recibido",
        defaultEn: "Payment receipt received",
      },
      {
        key: "p1",
        label: "Párrafo",
        multiline: true,
        default: "Hemos recibido tu comprobante de pago para {viaje}. Está pendiente de validación. Te enviaremos una confirmación al concluir la revisión. No necesitas volver a subir el mismo comprobante.",
        defaultEn: "We have received your payment receipt for {viaje}. It is awaiting validation. We will send a confirmation when the review is complete. There is no need to upload the same receipt again.",
      },
      {
        key: "button",
        label: "Botón",
        default: "Ver estado del pago",
        defaultEn: "View payment status",
      },
    ],
  },
  {
    key: "completa",
    code: "[20]",
    label: "Inscripción completada",
    when: "Al firmar el consentimiento, el último requisito.",
    vars: [V.nombre, V.viaje, V.fechas],
    fields: [
      {
        key: "subject",
        label: "Asunto",
        default: "Inscripción completada — {viaje}",
        defaultEn: "Registration complete — {viaje}",
      },
      {
        key: "preview",
        label: "Vista previa en la bandeja",
        hint: "Lo que se lee junto al asunto antes de abrir el correo.",
        default: "Inscripción completada — {viaje}",
        defaultEn: "Registration complete — {viaje}",
      },
      {
        key: "title",
        label: "Título",
        default: "Inscripción completada",
        defaultEn: "Registration complete",
      },
      {
        key: "p1",
        label: "Párrafo 1",
        multiline: true,
        default: "Tu inscripción para {viaje} ({fechas}) está completa. Los requisitos de participación han sido validados.",
        defaultEn: "Your registration for {viaje} ({fechas}) is complete. The participation requirements have been validated.",
      },
      {
        key: "p2",
        label: "Párrafo 2",
        multiline: true,
        default: "Consulta los detalles y materiales disponibles en tu cuenta.",
        defaultEn: "View available details and materials in your account.",
      },
      {
        key: "button",
        label: "Botón",
        default: "Ver mi experiencia",
        defaultEn: "View my experience",
      },
    ],
  },
];

export function getTemplateDef(key: string): TemplateDef | undefined {
  return EMAIL_TEMPLATES.find((t) => t.key === key);
}

/** Textos de un correo: lo guardado pisa al original, campo por campo. */
export type EmailCopy = Record<string, string>;

/** Lo que hay en la tabla para un correo: `campo → texto`. */
export type CopyOverrides = Record<string, string> | null | undefined;

/** Prefijo de la clave con que se guarda en `email_templates` un texto editado en inglés. */
export const EN_PREFIX = "en:";

/** El texto de fábrica en inglés de un campo (lo que sale si nadie lo editó). */
export function enDefault(field: CopyField): string {
  return field.defaultEn ?? field.default;
}

export function copyFor(
  templateKey: string,
  overrides?: CopyOverrides,
  locale: "es" | "en" = "es"
): EmailCopy {
  const def = getTemplateDef(templateKey);
  const out: EmailCopy = {};
  for (const field of def?.fields ?? []) {
    // En inglés: lo editado en la pestaña «Inglés» del panel (clave `en:campo`),
    // si no el texto de fábrica en inglés, y recién al final el castellano.
    if (locale === "en") {
      const saved = overrides?.[EN_PREFIX + field.key];
      out[field.key] =
        saved && saved.trim()
          ? saved
          : (field.defaultEn ?? field.default);
      continue;
    }
    const saved = overrides?.[field.key];
    out[field.key] = saved && saved.trim() ? saved : field.default;
  }
  return out;
}

export type CopyVars = Record<string, string | number | null | undefined>;

/**
 * Reemplaza `{variable}`. Si la variable viene vacía se lleva consigo los
 * paréntesis que la rodean y el espacio previo: «Sesión ({fechas}) y…» sin
 * fechas queda «Sesión y…». Una variable que no existe se deja tal cual, para
 * que el error de tipeo se vea en la vista previa.
 */
export function fill(text: string, vars: CopyVars): string {
  let out = text;
  for (const [name, value] of Object.entries(vars)) {
    if (value === null || value === undefined || value === "") {
      out = out.replace(new RegExp(`\\s?\\(\\s*\\{${name}\\}\\s*\\)`, "g"), "");
    }
  }
  return out.replace(/\{([a-zA-Z]+)\}/g, (whole, name: string) => {
    if (!(name in vars)) return whole;
    const value = vars[name];
    return value === null || value === undefined ? "" : String(value);
  });
}

/** `fill` + `**negrita**`, listo para meter dentro de un `<Paragraph>`. */
export function rich(text: string, vars: CopyVars): ReactNode {
  const parts = fill(text, vars).split(/\*\*([\s\S]+?)\*\*/g);
  return createElement(
    Fragment,
    null,
    ...parts.map((part, i) =>
      i % 2 === 1 ? createElement("strong", { key: i }, part) : part
    )
  );
}

/** Variables que usa un texto y que su correo no define (para validar al guardar). */
export function unknownVars(def: TemplateDef, text: string): string[] {
  const known = new Set(def.vars.map((v) => v.name));
  const found = new Set<string>();
  for (const m of text.matchAll(/\{([a-zA-Z]+)\}/g)) {
    if (!known.has(m[1])) found.add(m[1]);
  }
  return [...found];
}
