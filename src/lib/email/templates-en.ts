/**
 * Textos de fábrica en INGLÉS de los correos (01/12/2026). Son una traducción
 * del texto de la organización, hecha para que quien postuló desde el sitio en
 * inglés reciba el correo en su idioma: la organización los puede revisar y
 * cambiar en /admin/correos (pestaña «Inglés»). «recibida» no está acá porque
 * sus textos viven como `defaultEn` en `templates.ts`.
 */
export const EN_DEFAULTS: Record<string, Record<string, string>> = {
  aprobada: {
    subject: "Your application for {viaje} was approved",
    preview: "Only the payment is left to reserve your place in {viaje}",
    title: "Your application was approved",
    intro:
      "We reviewed your application for **{viaje}** ({fechas}) and it was approved. We are so glad you want to join us.",
    price_deposit:
      "You can now formally reserve your place. You can do so with a deposit of **{sena}**, or pay the full amount of **{total}**.",
    price_full:
      "You can now formally reserve your place. The contribution for this experience is **{total}**.",
    no_methods:
      "To reserve your place, payment is still pending. We will write to you with the details in the next few hours.",
    with_methods:
      "To reserve your place, payment is still pending. These are the available methods; choose the one that suits you and send us the receipt from your account.",
    pay_link: "Go to pay",
    account:
      "In your account you will find the details of the experience, and you can also upload your payment receipt there.",
    button: "View the experience and pay",
  },
  conversemos: {
    subject: "About your application — we would like to talk",
    preview: "About your application for {viaje} — we would like to talk",
    title: "We would like to talk",
    p1: "Thank you for applying to **{viaje}**.",
    p2: "Before moving forward, we would like to talk with you to get to know a little better some of the information you shared.",
    p3: "This does not mean your application has been declined; we simply want to make sure the experience is right and safe for you.",
    p4: "Our team will get in touch with you to arrange a conversation.",
  },
  rechazada: {
    subject: "About your application for {viaje}",
    preview: "About your application for {viaje}",
    title: "About your application",
    p1: "We read carefully what you shared about **{viaje}** and, this time, we will not be able to accompany you in this experience.",
    p2: "It is not a judgment of you or your process: every circle has its moment and its configuration, and part of our care is recognizing when it is not the right gathering. If you would like to talk about it, you can reply to this message and we will write to you.",
    p3: "The doors remain open for later. You can see the upcoming experiences on the calendar and apply whenever you feel ready.",
    button: "See upcoming experiences",
  },
  pago: {
    subject_sena: "Your place in {viaje} is reserved",
    preview_sena: "Your place in {viaje} is reserved",
    title_sena: "Your place is reserved",
    subject_completo: "Your payment for {viaje} is complete",
    preview_completo: "Your payment for {viaje} is complete",
    title_completo: "Your payment is complete",
    subject_pagado: "Your payment for {viaje} was confirmed",
    preview_pagado: "Your payment for {viaje} was confirmed",
    title_pagado: "Your payment was confirmed",
    sena_alegria: "We are delighted that you will be joining us at **{viaje}** ({fechas}).",
    body_sin_cargo: "Your place in **{viaje}** ({fechas}) has been confirmed at no charge.",
    body_completo:
      "We received the balance. Your registration for **{viaje}** ({fechas}) is fully paid, for a total of **{monto}**. Thank you for your trust.",
    body_sena: "We received your payment of **{monto}** and your place is now reserved.",
    body_pagado:
      "We received your payment of **{monto}** for **{viaje}** ({fechas}). Your place in the circle is confirmed.",
    saldo_pendiente:
      "You can complete the remaining balance (**{saldo}**) from your account up to 10 days before the trip. If you need to talk about the deadlines, write to us.",
    salud_sena:
      "We include an experience and intentions form that we ask you to complete so we can get to know you better and prepare your experience with the care it deserves.",
    salud_normal:
      "One important step remains: the full health form. It is longer than the first one and it is what allows us to prepare the ceremony and care for your process, so take your time and answer it calmly.",
    button_salud: "Complete the health form",
    gracias_sena: "Thank you for your trust! We are so glad to share this journey with you.",
    logistica:
      "We will write to you with the preparation and logistics details as the date approaches.",
    button_detalles: "View the details of the experience",
  },
  saldo: {
    subject: "Reminder of your pending balance",
    preview: "There is a pending balance for {viaje}",
    title: "Reminder of your pending balance",
    p1: "We hope you are doing well.",
    p2: "A reminder that you have a pending balance of **{saldo}** for **{viaje}** ({fechas}).",
    deadline: "You can complete your payment until **{fechaLimite}**, directly from your account.",
    no_deadline: "You can complete your payment before the experience, directly from your account.",
    p3: "If you need to arrange other deadlines, write to us freely and we will find a solution together.",
    p4: "We are so glad that we will soon be sharing this experience.",
    button: "View balance",
  },
  formularios: {
    subject: "You are almost done with your registration",
    preview: "You are almost done with your registration",
    title_both: "You are almost done with your registration",
    both_1: "We are delighted that you will soon be joining us at **{viaje}** ({fechas}).",
    both_2:
      "Your place is already reserved. Only two steps remain to complete your registration: the health form and the informed consent.",
    both_3:
      "The form will help us get to know you better and prepare your experience with the care it deserves.",
    both_4: "Afterwards you will be able to review and sign the informed consent.",
    button_both: "Complete the health form and informed consent",
    title_consent: "One step is missing",
    consent_1:
      "Your place in **{viaje}** ({fechas}) is reserved, but we still need your signed informed consent.",
    consent_2:
      "It is the document that explains what the experience involves, what the facilitator's role is and how we care for your information. It is read calmly and signed by writing your full name.",
    button_consent: "Read and sign",
    closing: "If you have any questions or need help, write to us freely.",
  },
  datos: {
    subject: "Everything you need to know to arrive at {viaje}",
    preview: "Everything you need to know to arrive at {viaje}",
    title: "Everything you need to know for your arrival",
    intro: "We are getting close. Here are the details for your arrival at **{viaje}**.",
    button: "See all the details",
    closing: "If you have any questions before you arrive, write to us. We look forward to seeing you.",
  },
  encuesta: {
    subject: "We would love to hear from you",
    preview: "A short anonymous survey about {viaje}",
    title: "We would love to hear from you",
    p1: "Now that a few days have passed, we would love to hear your view on what you experienced at **{viaje}**.",
    p2: "What you share helps us take better care of this space and of those who come after. This short survey is anonymous and will take no more than one or two minutes to answer.",
    button: "Share my experience",
    closing:
      "If you would rather tell us in writing or talk it through, just reply to this email. That helps us a lot too.\nThank you for your honesty.",
  },
};
