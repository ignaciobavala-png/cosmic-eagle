/**
 * La encuesta de experiencia, el correo [9] del embudo (docs/COMUNICACIONES.md).
 *
 * **El castellano es literal** del documento que mandó la organización el 16/12
 * (`docs/entregas/2026-12-16-encuesta/Cosmic_Eagle_Encuesta.docx`): mayúsculas,
 * puntos finales y masculinos genéricos incluidos ("satisfecho", "seguro"). No
 * se reescribe sin consultarles. El inglés es traducción nuestra, para quien
 * postuló desde `/en`: hay que pasárselo a revisar.
 *
 * Las claves de `IMPROVEMENTS` son las que acepta el CHECK de
 * `survey_responses.improvements` (migración 20261216120000): agregar una opción
 * es tocar los dos lados.
 */

export type SurveyLocale = "es" | "en";

type L = Record<SurveyLocale, string>;

export const SURVEY_INTRO: Record<SurveyLocale, { eyebrow: string; title: string; paragraphs: string[] }> = {
  es: {
    eyebrow: "Encuesta de experiencia",
    title: "¡Hola! Esperamos que estés muy bien.",
    paragraphs: [
      "Muchas gracias por haber sido parte de este último viaje. Nos encantaría recibir tu feedback sobre la experiencia para poder seguir mejorando y ofrecerles siempre a todos un mejor servicio y acompañamiento.",
      "Esta breve encuesta es anónima y no te tomará más de uno o dos minutos en responder. Agradecemos mucho la información que nos puedas compartir.",
    ],
  },
  en: {
    eyebrow: "Experience survey",
    title: "Hello! We hope you are doing well.",
    paragraphs: [
      "Thank you so much for being part of this last journey. We would love to hear your feedback about the experience so we can keep improving and always offer everyone better service and support.",
      "This short survey is anonymous and will take no more than one or two minutes to answer. We truly appreciate anything you can share with us.",
    ],
  },
};

export const SURVEY_CLOSING: Record<SurveyLocale, { support: string; thanks: string }> = {
  es: {
    support: "Si necesitas acompañamiento posterior, puedes contactar directamente a nuestro equipo.",
    thanks: "¡Muchas gracias por ayudarnos a seguir evolucionando juntos! ♡",
  },
  en: {
    support: "If you need further support after the experience, you can contact our team directly.",
    thanks: "Thank you so much for helping us keep evolving together! ♡",
  },
};

/** Escala de 5 a 1: el valor es lo que se guarda, la etiqueta lo que se lee. */
type Scale = { value: number; label: L }[];

export const Q_FIRST_TIME: L = {
  es: "1. ¿Es tu primera ceremonia con Cosmic Eagle?",
  en: "1. Is this your first ceremony with Cosmic Eagle?",
};

export const YES: L = { es: "Sí.", en: "Yes." };
export const NO: L = { es: "No.", en: "No." };

export const Q_SATISFACTION: L = {
  es: "2. ¿Qué tan satisfecho estás con tu experiencia en general?",
  en: "2. How satisfied are you with your experience overall?",
};

export const SATISFACTION: Scale = [
  { value: 5, label: { es: "5 — Muy satisfecho.", en: "5 — Very satisfied." } },
  { value: 4, label: { es: "4 — Satisfecho.", en: "4 — Satisfied." } },
  { value: 3, label: { es: "3 — Medianamente satisfecho.", en: "3 — Moderately satisfied." } },
  { value: 2, label: { es: "2 — Poco satisfecho.", en: "2 — Slightly satisfied." } },
  { value: 1, label: { es: "1 — Muy insatisfecho.", en: "1 — Very dissatisfied." } },
];

export const Q_INTENTIONS: L = {
  es: "3. ¿En qué medida pudiste avanzar en tus intenciones personales?",
  en: "3. To what extent were you able to move forward with your personal intentions?",
};

export const INTENTIONS: Scale = [
  { value: 5, label: { es: "5 — Totalmente.", en: "5 — Completely." } },
  { value: 4, label: { es: "4 — En gran medida.", en: "4 — To a great extent." } },
  { value: 3, label: { es: "3 — Parcialmente.", en: "3 — Partially." } },
  { value: 2, label: { es: "2 — Muy poco.", en: "2 — Very little." } },
  { value: 1, label: { es: "1 — Para nada.", en: "1 — Not at all." } },
];

/** La opción de la 3 que no es un número: se guarda como `intentions = null`. */
export const NO_INTENTIONS: L = {
  es: "No tenía intenciones específicas.",
  en: "I had no specific intentions.",
};

export const Q_SAFETY: L = {
  es: "4. ¿Qué tan seguro, cuidado y acompañado te sentiste durante la ceremonia?",
  en: "4. How safe, cared for and supported did you feel during the ceremony?",
};

export const SAFETY: Scale = [
  { value: 5, label: { es: "5 — Muy seguro, cuidado y acompañado.", en: "5 — Very safe, cared for and supported." } },
  { value: 4, label: { es: "4 — Bastante.", en: "4 — Quite." } },
  { value: 3, label: { es: "3 — Medianamente.", en: "3 — Moderately." } },
  { value: 2, label: { es: "2 — Poco.", en: "2 — A little." } },
  { value: 1, label: { es: "1 — Para nada.", en: "1 — Not at all." } },
];

export const Q_RECOMMEND: L = {
  es: "5. ¿Recomendarías esta experiencia a otras personas?",
  en: "5. Would you recommend this experience to others?",
};

export const Q_IMPROVEMENTS: L = {
  es: "6. ¿En qué aspectos crees que podríamos mejorar?",
  en: "6. In which areas do you think we could improve?",
};

export const Q_IMPROVEMENTS_HINT: L = {
  es: "Puedes seleccionar una o varias opciones.",
  en: "You can select one or more options.",
};

export const IMPROVEMENTS: { key: string; label: L }[] = [
  { key: "lugar", label: { es: "Lugar e instalaciones.", en: "Venue and facilities." } },
  { key: "sala", label: { es: "Comodidad de la sala ceremonial.", en: "Comfort of the ceremonial room." } },
  { key: "ambientacion", label: { es: "Temperatura y ambientación.", en: "Temperature and atmosphere." } },
  { key: "musica", label: { es: "Música y sonido.", en: "Music and sound." } },
  { key: "alimentacion", label: { es: "Alimentación.", en: "Food." } },
  { key: "preparacion", label: { es: "Información y preparación previa.", en: "Information and prior preparation." } },
  { key: "explicaciones", label: { es: "Explicaciones durante la ceremonia.", en: "Explanations during the ceremony." } },
  { key: "logistica", label: { es: "Organización y logística.", en: "Organization and logistics." } },
  { key: "seguridad", label: { es: "Protocolos de seguridad y cuidado.", en: "Safety and care protocols." } },
  { key: "privacidad", label: { es: "Privacidad y respeto de los límites personales.", en: "Privacy and respect for personal boundaries." } },
  { key: "vinculo_guia", label: { es: "Comunicación y vínculo con el guía.", en: "Communication and connection with the guide." } },
  { key: "atencion_guia", label: { es: "Atención y acompañamiento del guía.", en: "Attention and support from the guide." } },
  { key: "equipo", label: { es: "Atención del equipo de apoyo.", en: "Attention from the support team." } },
  { key: "integracion", label: { es: "Acompañamiento posterior e integración.", en: "Follow-up support and integration." } },
  { key: "otro", label: { es: "Otro.", en: "Other." } },
];

/**
 * "Ninguno." no es una clave más: es el arreglo vacío. En el formulario se
 * marca como cualquier otra y desmarca al resto (y al revés).
 */
export const NONE: L = { es: "Ninguno.", en: "None." };

export const IMPROVEMENT_KEYS = IMPROVEMENTS.map((i) => i.key);

export const Q_COMMENT: L = {
  es: "7. ¿Hay algo más que quieras compartir con nosotros?",
  en: "7. Is there anything else you would like to share with us?",
};

export const Q_COMMENT_HINT: L = {
  es: "Comentarios, sugerencias o aspectos de tu experiencia que consideres importante que conozcamos. (Opcional)",
  en: "Comments, suggestions or aspects of your experience you think it is important for us to know. (Optional)",
};

/** Textos de la interfaz que no están en el documento: son nuestros. */
export const SURVEY_UI: Record<
  SurveyLocale,
  { submit: string; sending: string; thanksTitle: string; answeredTitle: string; answeredBody: string; missing: string; error: string }
> = {
  es: {
    submit: "Enviar encuesta",
    sending: "Enviando…",
    thanksTitle: "¡Gracias por responder!",
    answeredTitle: "Esta encuesta ya fue respondida",
    answeredBody: "Recibimos tus respuestas. Gracias por tomarte el tiempo.",
    missing: "Responde las preguntas 1 a 6 para poder enviar la encuesta.",
    error: "No pudimos guardar tus respuestas. Inténtalo de nuevo en unos minutos.",
  },
  en: {
    submit: "Send survey",
    sending: "Sending…",
    thanksTitle: "Thank you for answering!",
    answeredTitle: "This survey has already been answered",
    answeredBody: "We received your answers. Thank you for taking the time.",
    missing: "Please answer questions 1 to 6 to send the survey.",
    error: "We could not save your answers. Please try again in a few minutes.",
  },
};
