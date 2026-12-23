import { unstable_cache } from "next/cache";
import { createPublicClient } from "./supabase/public";
import { IMAGES } from "./constants";
import type { Faq } from "./faqs";
import { HOME_FAQS, HOME_FAQS_EN } from "./home-faqs";
import { TEXT_ALIGN_OPTIONS, type TextAlign } from "./text-align";

/**
 * Registro de slots editables desde /admin/multimedia.
 *
 * El codigo es la fuente de verdad de QUE slots existen y cual es su valor por
 * defecto; la tabla `site_content` solo guarda los overrides. Consecuencias:
 *
 * - Seccion nueva: se agregan las entradas aca y el panel las lista solo, sin
 *   migracion ni tocar la UI del admin.
 * - Slot renombrado o borrado: la fila vieja queda huerfana y se ignora.
 * - Base caida o cache frio: renderiza el `fallback` del repo, nunca vacio.
 *
 * Ojo al cambiar un `fallback` de un slot que ya tiene override cargado: el
 * override sigue ganando y el cambio no se ve. Por eso el panel marca cuales
 * estan editados y ofrece "volver al original".
 *
 * Los `label` y `help` los leen Estela y Sofia: van en castellano y dicen donde
 * cae la cosa, no como se llama la variable.
 */

export type SlotType = "text" | "multiline" | "image" | "boolean" | "choice";

export type Slot = {
  key: string;
  label: string;
  help: string;
  type: SlotType;
  fallback: string;
  /**
   * Solo textos: el original en ingles. Es lo que se ve en `/en` mientras no
   * haya una fila `<key>.en`; sin el, `/en` cae al castellano.
   */
  fallbackEn?: string;
  /** Solo `choice`: las opciones, en el orden en que se muestran. */
  options?: readonly { value: string; label: string }[];
  /** Solo imagenes: proporcion del recorte, para la preview del panel. */
  ratio?: string;
  /** Solo imagenes: lado mayor al que se redimensiona antes de subir. */
  maxPx?: number;
  /**
   * Solo `image`: el slot acepta tambien un video corto de fondo. El valor sigue
   * siendo una sola URL y el renderer decide por la extension (`isVideoUrl`), asi
   * que la clienta puede pasar de foto a video y volver sin que cambie nada mas.
   * Se marca solo en los slots que en el mockup son pantalla completa: un video
   * en una foto chica no aporta y gasta egress.
   */
  video?: true;
};

/**
 * Lectura de un slot `boolean`. El valor guardado es "true" / "false" y el
 * default es SIEMPRE mostrar: un slot sin fila, o con un valor raro escrito a
 * mano en la base, tiene que renderizar la pagina como estaba antes de que el
 * tilde existiera.
 */
export function isEnabled(value: string): boolean {
  return value !== "false";
}

/** La alineación de un bloque de párrafos. Va justo después de su texto. */
function alignSlot<K extends string>(key: K, label: string, fallback: TextAlign) {
  return {
    key: `${key}.align` as const,
    label: `${label} · alineación`,
    help: "Hacia dónde se acomodan los párrafos de este texto. Vale para los dos idiomas.",
    type: "choice" as const,
    options: TEXT_ALIGN_OPTIONS,
    fallback,
  };
}

/**
 * El slot de la imagen de un tema de la biblioteca. Una función y no un `map`
 * sobre una lista: así la key sale como literal (`contenidos.tema.salud.image`)
 * y `SlotKey` no se ensancha a `string`.
 */
function topicSlot<V extends string>(value: V, label: string, fallback: string) {
  return {
    key: `contenidos.tema.${value}.image` as const,
    label: `Tarjeta de tema: ${label}`,
    help: "La imagen de la tarjeta de este tema en el índice de la biblioteca. El nombre del tema va abajo, sobre la imagen.",
    type: "image" as const,
    fallback,
    ratio: "4/5",
    maxPx: 1200,
  };
}

/**
 * Las dos casillas de una pregunta de la home. Salen de `home-faqs.ts`, que
 * tiene los textos originales; el `id` es parte de la key, no se renombra.
 */
function homeFaqSlots(faq: Faq, i: number) {
  const en = HOME_FAQS_EN.find((other) => other.id === faq.id);
  return [
    {
      key: `home.faq.${faq.id}.question` as const,
      label: `Pregunta ${i + 1}`,
      help: "La pregunta, tal como se lee en la portada.",
      type: "text" as const,
      fallback: faq.question,
      fallbackEn: en?.question,
    },
    {
      key: `home.faq.${faq.id}.answer` as const,
      label: `Respuesta ${i + 1}`,
      help: `La respuesta a “${faq.question}”. Deja una línea en blanco para separar un párrafo de otro.`,
      type: "multiline" as const,
      fallback: faq.answer,
      fallbackEn: en?.answer,
    },
  ];
}

export type SlotGroup = {
  id: string;
  title: string;
  /** Ruta publica donde se ve el grupo, para el link "Ver en el sitio". */
  href: string;
  slots: readonly Slot[];
};

export const SITE_CONTENT_TAG = "site-content";

export const SITE_GROUPS = [
  {
    id: "home",
    title: "Inicio",
    href: "/",
    slots: [
      {
        key: "home.hero.image",
        label: "Imagen de portada",
        help: "El banner grande que ocupa toda la pantalla al entrar. Se acerca despacio sola. Apaisada, cuanto más ancha mejor, y con la figura hacia el centro: los bordes se recortan.",
        type: "image",
        fallback: IMAGES.homeHero,
        ratio: "16/9",
        maxPx: 1920,
        video: true,
      },
      {
        key: "home.frase.left",
        label: "Frase · primera mitad",
        help: "La frase grande que ocupa toda la pantalla debajo de la portada: esta es la primera línea.",
        type: "text",
        fallback: "Somos mucho más",
      },
      {
        key: "home.frase.right",
        label: "Frase · segunda mitad",
        help: "La segunda línea de la misma frase. Se muestra en blanco, debajo de la primera.",
        type: "text",
        fallback: "que nuestra historia",
      },
      {
        key: "home.relato.body",
        label: "Relato · “Los seres humanos…”",
        help: "El texto sobre fondo azul que va debajo de la frase grande. Deja una línea en blanco para separar un párrafo de otro.",
        type: "multiline",
        fallback: "Los seres humanos estamos en constante evolución. A medida que expandimos nuestra conciencia, comenzamos a descubrir que somos mucho más que nuestra historia personal, nuestra mente o la realidad que percibimos a través de los sentidos.\n\nNuestro trabajo explora este potencial evolutivo y la naturaleza multidimensional de la experiencia humana: nuestra capacidad de transformarnos, de acceder a niveles más profundos de inteligencia y de reconectar con la dimensión del alma.",
        fallbackEn: "Human beings are in constant evolution. As we expand our consciousness, we begin to discover that we are much more than our personal history, our mind, or the reality we perceive through the senses.\n\nOur work explores this evolutionary potential and the multidimensional nature of human experience: our capacity to transform, to access deeper levels of intelligence, and to reconnect with the soul dimension.",
      },
      alignSlot("home.relato", "Relato", "left"),
      {
        key: "home.relato.keywords",
        label: "Relato · palabras en dorado",
        help: "Las palabras o frases que van en dorado, separadas por comas. Tienen que estar escritas igual que en el texto; si una no aparece, se ignora.",
        type: "text",
        fallback: "conciencia, potencial evolutivo, dimensión del alma",
        fallbackEn: "consciousness, evolutionary potential, soul dimension",
      },
      {
        key: "home.relato.cta",
        label: "Relato · botón",
        help: "El texto del botón que va debajo del relato y lleva a Experiencias.",
        type: "text",
        fallback: "Explorar experiencias",
        fallbackEn: "Explore experiences",
      },
      {
        key: "home.proposito.title",
        label: "Propósito · título",
        help: "El título de la pantalla azul de Propósito. Se muestra siempre en mayúsculas.",
        type: "text",
        fallback: "Propósito",
        fallbackEn: "Purpose",
      },
      {
        key: "home.proposito.body",
        label: "Propósito · texto",
        help: "El texto debajo de ese título.",
        type: "multiline",
        fallback: "Nuestro propósito es impulsar la evolución humana, creando espacios que permitan a cada persona transformar su realidad, expandir su conciencia y profundizar la conexión con su alma.",
        fallbackEn: "Our purpose is to fuel human evolution, creating spaces that allow each person to transform their reality, expand their consciousness, and deepen the connection with their soul.",
      },
      alignSlot("home.proposito", "Propósito", "center"),
      {
        key: "home.proposito.keywords",
        label: "Propósito · palabras en dorado",
        help: "Las palabras o frases que van en dorado, separadas por comas. Tienen que estar escritas igual que en el texto; si una no aparece, se ignora.",
        type: "text",
        fallback: "evolución, transformar, conciencia, alma",
        fallbackEn: "evolution, transform, consciousness, soul",
      },
      {
        key: "home.proposito.cta",
        label: "Propósito · botón",
        help: "El texto del botón que lleva a Nosotros.",
        type: "text",
        fallback: "Ir más profundo",
        fallbackEn: "Go deeper",
      },
      {
        key: "home.faqs.title",
        label: "Preguntas · título",
        help: "El título de las preguntas frecuentes de la portada. Las preguntas se editan más abajo, en “Inicio · Preguntas frecuentes”.",
        type: "text",
        fallback: "¿Con curiosidad por el viaje?",
        fallbackEn: "Curious about the journey?",
      },
      {
        key: "home.faqs.intro",
        label: "Preguntas · introducción",
        help: "La frase corta debajo de ese título.",
        type: "multiline",
        fallback: "Aquí van algunas cosas que quizás quieras saber antes de seguir explorando.",
        fallbackEn: "Here are a few things you may want to know before exploring further.",
      },
      alignSlot("home.faqs.intro", "Preguntas · introducción", "center"),
      {
        key: "home.cierre.text",
        label: "Frase de cierre",
        help: "La frase sobre la última imagen. Cada salto de línea parte la frase en un renglón nuevo.",
        type: "multiline",
        fallback: "Cuando el alma está lista,\nel camino aparece",
        fallbackEn: "When the soul is ready,\nthe path appears",
      },
      // El panel es copia fiel del sitio (23/12): un slot que ninguna pagina
      // dibuja no va en el registro. Se fueron `home.promesas.*`,
      // `home.atmos.text`, `home.voces.image`, `home.viajes.image`,
      // `home.tecnologia.image` y `viajes.hero|about|banner.*`. Las filas y los
      // archivos quedan en la base: si la seccion vuelve, se usa la misma key.
      {
        key: "home.cierre.image",
        label: "Imagen de cierre",
        help: "La foto del final, a pantalla completa, con la frase de cierre encima.",
        type: "image",
        fallback: IMAGES.homeCierre,
        ratio: "16/9",
        maxPx: 1920,
        video: true,
      },
      {
        key: "home.cierre.overlay",
        label: "Mostrar la frase sobre la imagen de cierre",
        help: "Si lo destildas, la pantalla final queda solo con la imagen, sin la frase encima.",
        type: "boolean",
        fallback: "true",
      },
    ],
  },
  {
    id: "home-faqs",
    title: "Inicio · Preguntas frecuentes",
    href: "/",
    slots: [
      alignSlot("home.faqs.respuestas", "Respuestas", "left"),
      ...HOME_FAQS.flatMap(homeFaqSlots),
    ],
  },
  {
    id: "nosotros",
    title: "Nosotros",
    href: "/nosotros",
    slots: [
      {
        key: "nosotros.hero.image",
        label: "Imagen de portada",
        help: "Banner de arriba de todo en Nosotros.",
        type: "image",
        fallback: IMAGES.almas,
        ratio: "16/9",
        maxPx: 1920,
        video: true,
      },
      {
        key: "nosotros.hero.title",
        label: "Título de portada",
        help: "El texto grande sobre el banner de Nosotros.",
        type: "multiline",
        fallback: "Un espacio de luz y amor.",
      },
      {
        key: "nosotros.hero.subtitle",
        label: "Bajada de portada",
        help: "La frase corta debajo del título.",
        type: "text",
        fallback: "+10 años acompañando transformaciones",
      },
      {
        key: "nosotros.hero.overlay",
        label: "Mostrar el título sobre la portada",
        help: "Si lo destildas, el banner de Nosotros queda solo con la imagen: no se ven ni el título ni la bajada.",
        type: "boolean",
        fallback: "true",
      },
      {
        key: "nosotros.palabras",
        label: "Las cuatro palabras",
        help: "Las palabras de la franja dorada debajo de la portada, separadas por comas.",
        type: "text",
        fallback: "Liberar, Recordar, Reconectar, Encarnar",
        fallbackEn: "Release, Remember, Reconnect, Embody",
      },
      {
        key: "nosotros.somos.body",
        label: "Quiénes somos · “Somos investigadores…”",
        help: "El texto de la pantalla azul. Deja una línea en blanco para separar un párrafo de otro.",
        type: "multiline",
        fallback: "Somos investigadores y exploradores apasionados de la conciencia, la transformación humana y la naturaleza de la realidad.\n\nNuestro trabajo se nutre de la exploración de la metafísica, las civilizaciones antiguas, las filosofías espirituales, las tradiciones de sanación, las prácticas de bienestar, los estudios de la conciencia y el conocimiento cósmico.\n\nExistimos para quienes sienten el llamado de ir más allá de la transformación personal y entrar en un proceso evolutivo más profundo: expandir la conciencia, liberar patrones limitantes, fortalecer la conexión con el alma y explorar las capacidades que pueden emerger a medida que esa conexión se profundiza.\n\nA través de un cuerpo de conocimiento en constante evolución, prácticas y tecnologías cósmicas, ofrecemos un camino hacia el recuerdo y la encarnación de la luz, la inteligencia y el potencial que existen dentro de cada ser humano.",
        fallbackEn: "We are researchers and explorers passionate about consciousness, human transformation, and the nature of reality.\n\nOur work draws on the exploration of metaphysics, ancient civilizations, spiritual philosophies, healing traditions, wellbeing practices, consciousness studies, and cosmic knowledge.\n\nWe exist for those who feel the call to go beyond personal transformation and enter a deeper evolutionary process: expanding consciousness, releasing limiting patterns, strengthening the connection with the soul, and exploring the capacities that can emerge as that connection deepens.\n\nThrough a body of knowledge in constant evolution, cosmic practices, and technologies, we offer a path toward remembering and embodying the light, the intelligence, and the potential that exist within every human being.",
      },
      alignSlot("nosotros.somos", "Quiénes somos", "left"),
      {
        key: "nosotros.proposito.title",
        label: "Propósito · título",
        help: "El título de la pantalla dorada de Propósito.",
        type: "text",
        fallback: "Propósito",
        fallbackEn: "Purpose",
      },
      {
        key: "nosotros.proposito.body",
        label: "Propósito · texto",
        help: "El texto debajo de ese título. Deja una línea en blanco para separar un párrafo de otro.",
        type: "multiline",
        fallback: "Nuestro propósito es impulsar la evolución humana, creando espacios que permitan a cada persona transformar su realidad, expandir su conciencia y profundizar la conexión con su alma.\n\nAcompañamos a personas en distintas etapas de este camino: desde quienes comienzan un proceso de profunda transformación, hasta sanadores, guías y practicantes experimentados que están entrando en nuevas etapas de evolución, desarrollo y servicio.",
        fallbackEn: "Our purpose is to fuel human evolution, creating spaces that allow each person to transform their reality, expand their consciousness, and deepen the connection with their soul.\n\nWe accompany people at different stages of this path: from those beginning a process of deep transformation, to healers, guides, and experienced practitioners entering new stages of evolution, development, and service.",
      },
      alignSlot("nosotros.proposito", "Propósito", "left"),
      {
        key: "nosotros.proposito.keywords",
        label: "Propósito · palabras en negrita",
        help: "Las palabras o frases que van en negrita, separadas por comas. Tienen que estar escritas igual que en el texto; si una no aparece, se ignora.",
        type: "text",
        fallback: "impulsar la evolución humana, transformación, evolución",
        fallbackEn: "fuel human evolution, transformation, evolution",
      },
      // `nosotros.frase` y `nosotros.proposito.overlay` se fueron del panel el
      // 06/10: sobre esa imagen va ahora fija la frase "Nuestro rol no es
      // definir..." (pedido de Sofía). Las filas quedan en la base.
      // Las dos keys de abajo son las de los bloques "Evolución Consciente" y
      // "Metodología", que el rediseño de Julia elimina. Se REUSAN a proposito,
      // con la misma key y otra etiqueta: asi la foto que la clienta ya subio
      // desde el panel sigue apareciendo en la pagina nueva. Renombrarlas
      // dejaria las filas huerfanas y la pagina con los assets del repo.
      {
        key: "nosotros.proposito.image",
        label: "Imagen de la frase central",
        help: "La foto a pantalla completa que va detrás de la frase. Se ve oscurecida, así que conviene una imagen atmosférica y no un retrato.",
        type: "image",
        fallback: IMAGES.nosotrosProposito,
        ratio: "16/9",
        maxPx: 1920,
        video: true,
      },
      {
        key: "nosotros.cita",
        label: "Frase sobre la imagen central",
        help: "La frase “Nuestro rol no es definir…”, sobre la foto a pantalla completa.",
        type: "multiline",
        fallback: "Nuestro rol no es definir lo que alguien debe experimentar o en qué debe convertirse, sino crear las condiciones para que su propio proceso se despliegue",
        fallbackEn: "Our role is not to define what someone should experience or become, but to create the conditions for their own process to unfold",
      },
      {
        key: "nosotros.enfoque.title",
        label: "Nuestro enfoque · título",
        help: "El título de la pantalla dorada de Nuestro enfoque.",
        type: "text",
        fallback: "Nuestro enfoque",
        fallbackEn: "Our approach",
      },
      {
        key: "nosotros.enfoque.body",
        label: "Nuestro enfoque · texto",
        help: "El texto debajo de ese título. Deja una línea en blanco para separar un párrafo de otro.",
        type: "multiline",
        fallback: "Este trabajo está dirigido a personas dispuestas a atravesar procesos profundos de transformación y liberar estructuras que limitan su evolución; a sanadores y practicantes que buscan abrirse a nuevas formas de conocimiento; a líderes que quieren expandir sus capacidades; y a quienes buscan mayor claridad sobre el propósito y el camino de su vida.\n\nPara quienes ya están inmersos en un proceso evolutivo, ofrece también la posibilidad de acceder a capas más profundas de conocimiento sobre la conciencia, el alma y la evolución humana.",
        fallbackEn: "This work is for people willing to go through deep processes of transformation and to release the structures that limit their evolution; for healers and practitioners seeking to open themselves to new forms of knowledge; for leaders who want to expand their capacities; and for those seeking greater clarity about the purpose and direction of their life.\n\nFor those already immersed in an evolutionary process, it also offers the possibility of accessing deeper layers of knowledge about consciousness, the soul, and human evolution.",
      },
      alignSlot("nosotros.enfoque", "Nuestro enfoque", "left"),
      {
        key: "nosotros.enfoque.keywords",
        label: "Nuestro enfoque · palabras en negrita",
        help: "Las palabras o frases que van en negrita, separadas por comas. Tienen que estar escritas igual que en el texto; si una no aparece, se ignora.",
        type: "text",
        fallback: "liberar estructuras, expandir sus capacidades, capas más profundas de conocimiento",
        fallbackEn: "release the structures, expand their capacities, deeper layers of knowledge",
      },
      // La pantalla de Estela: editable desde el 02/11 (pedido de Sofía).
      {
        key: "nosotros.estela.title",
        label: "Fundadora · título",
        help: "El título de la pantalla azul de Estela, casi al final de Nosotros.",
        type: "text",
        fallback: "Fundadora",
        fallbackEn: "Founder",
      },
      {
        key: "nosotros.estela.p1",
        label: "Estela, founder · párrafo 1",
        help: "Primer párrafo de la pantalla de Estela.",
        type: "multiline",
        fallback:
          "Estela lleva más de 25 años explorando la conciencia, la mente, el alma y el potencial humano. Su camino ha sido principalmente experiencial: una búsqueda constante por comprender quiénes somos, cómo funcionamos y hasta dónde podemos evolucionar.",
        fallbackEn: "Estela has spent more than 25 years exploring consciousness, the mind, the soul, and human potential. Her path has been mainly experiential: a constant search to understand who we are, how we work, and how far we can evolve.",
      },
      {
        key: "nosotros.estela.p2",
        label: "Estela, founder · párrafo 2",
        help: "Segundo párrafo de la pantalla de Estela.",
        type: "multiline",
        fallback:
          "A lo largo de estos años ha estudiado y experimentado con distintas corrientes y herramientas, desde la psicología, la metafísica y las filosofías espirituales hasta el yoga, la meditación, la energía Kundalini, la nutrición consciente, las prácticas energéticas, el chamanismo, las plantas de poder y los estados expandidos de conciencia.",
        fallbackEn: "Over the years she has studied and experimented with different currents and tools, from psychology, metaphysics, and spiritual philosophies to yoga, meditation, Kundalini energy, conscious nutrition, energy practices, shamanism, plant medicine, and expanded states of consciousness.",
      },
      {
        key: "nosotros.estela.p3",
        label: "Estela, founder · párrafo 3",
        help: "Tercer párrafo de la pantalla de Estela.",
        type: "multiline",
        fallback:
          "Con el tiempo, todo este recorrido fue convergiendo en una práctica propia para acompañar procesos de transformación y evolución. Su enfoque integra conocimiento ancestral, herramientas contemporáneas, prácticas energéticas y lo que ella llama conocimiento cósmico: información y tecnologías que ha ido recibiendo y explorando a través de estados expandidos de conciencia y de su conexión con otras dimensiones e inteligencias superiores.",
        fallbackEn: "Over time, this whole journey converged into a practice of her own to accompany processes of transformation and evolution. Her approach integrates ancestral knowledge, contemporary tools, energy practices, and what she calls cosmic knowledge: information and technologies she has been receiving and exploring through expanded states of consciousness and her connection with other dimensions and higher intelligences.",
      },
      {
        key: "nosotros.estela.p4",
        label: "Estela, founder · párrafo 4",
        help: "Cuarto y último párrafo de la pantalla de Estela.",
        type: "multiline",
        fallback:
          "Hoy acompaña a personas de distintas partes del mundo en procesos de liberación de patrones y memorias, reconexión con el alma, expansión de conciencia, despertar espiritual y desarrollo de capacidades intuitivas y energéticas. También enseña y acompaña a hombres y mujeres medicina, terapeutas y guías a profundizar en sus propias herramientas, expandir sus capacidades y llevar su práctica a un nuevo nivel.",
        fallbackEn: "Today she accompanies people from different parts of the world in processes of releasing patterns and memories, reconnecting with the soul, expanding consciousness, spiritual awakening, and developing intuitive and energetic capacities. She also teaches and accompanies medicine men and women, therapists, and guides to deepen their own tools, expand their capacities, and take their practice to a new level.",
      },
      alignSlot("nosotros.estela", "Fundadora", "left"),
      {
        key: "nosotros.metodologia.image",
        label: "Imagen de cierre",
        help: "El fondo de la última pantalla, la del título “Un viaje hacia el Humano Luminoso”. Se ve tenue detrás del texto.",
        type: "image",
        fallback: IMAGES.nosotrosMetodologia,
        ratio: "16/9",
        maxPx: 1920,
        video: true,
      },
      {
        key: "nosotros.metodologia.overlay",
        label: "Mostrar el título y los botones del cierre",
        help: "Si lo destildas, la última pantalla queda solo con la imagen, sin el título ni los botones.",
        type: "boolean",
        fallback: "true",
      },
      {
        key: "nosotros.cierre.title",
        label: "Título del cierre",
        help: "El titular de la última pantalla. Cada salto de línea que escribas parte el título en una línea nueva. Si lo dejas vacío se muestran solo los botones.",
        type: "multiline",
        // Pedido de la organización (23/09): "Humano de Luz" en vez de
        // "Humano Luminoso" — en inglés se mantiene "Luminous Human".
        fallback: "Un viaje hacia el\nHumano de Luz",
      },
    ],
  },
  {
    id: "viajes",
    title: "Viajes",
    href: "/viajes",
    slots: [
      {
        key: "viajes.sesiones.title",
        label: "Sesiones · título",
        help: "El título cuando se elige este filtro, y el de su columna en “Todas”.",
        type: "text",
        fallback: "Sesiones",
        fallbackEn: "Sessions",
      },
      {
        key: "viajes.sesiones.subtitle",
        label: "Sesiones · bajada",
        help: "La frase en cursiva debajo del título.",
        type: "text",
        fallback: "Un viaje hacia tu esencia",
        fallbackEn: "A journey into your essence",
      },
      {
        key: "viajes.sesiones.body",
        label: "Sesiones · texto",
        help: "Los párrafos de presentación. Con “Todas” se ve sólo el primero. Deja una línea en blanco para separar un párrafo de otro.",
        type: "multiline",
        fallback: "Una sesión es un viaje de aproximadamente cinco horas en el que exploras nuevas dimensiones de tu conciencia, profundizas la conexión con tu alma y liberas los condicionamientos que limitan tu potencial evolutivo.\n\nTrabajamos con la medicina, la respiración del corazón y el trabajo energético, en un espacio de cuidado, confianza y respeto. Las dosis son individualizadas y el acompañamiento es personalizado: el objetivo no es perder la conciencia, sino mantenerla activa y favorecer su expansión.\n\nNo necesitas experiencia previa. Cada viaje es único y cada solicitud se evalúa de forma individual. Antes de participar completas un formulario confidencial de salud e intenciones y un consentimiento informado, y una vez confirmada tu participación recibes las indicaciones para preparar tu viaje.\n\nLa jornada termina con una comida compartida y un espacio de recuperación antes de volver a casa. Por seguridad, conviene organizar el traslado con anticipación y no conducir hasta el día siguiente.\n\nEl valor incluye la medicina, el espacio, la experiencia ceremonial y la comida de cierre.\n\nLa integración es parte del viaje: después recibes orientaciones y un canal de comunicación para compartir cómo sigue tu proceso.",
        fallbackEn: "A session is a journey of about five hours in which you explore new dimensions of your consciousness, deepen the connection with your soul, and release the conditioning that limits your evolutionary potential.\n\nWe work with the medicine, heart breathing, and energy work, in a space of care, trust, and respect. Doses are individualized and guidance is personal: the goal is not to lose consciousness, but to keep it active and support its expansion.\n\nNo previous experience is needed. Every journey is unique and every application is assessed individually. Before taking part you complete a confidential health and intentions form and an informed consent, and once your participation is confirmed you receive the guidelines to prepare for your journey.\n\nThe day ends with a shared meal and a recovery space before heading home. For your safety, arrange your transport in advance and do not drive until the following day.\n\nThe price includes the medicine, the space, the ceremonial experience, and the closing meal.\n\nIntegration is part of the journey: afterwards you receive guidance and a communication channel to share how your process continues.",
      },
      alignSlot("viajes.sesiones", "Sesiones", "left"),
      {
        key: "viajes.retiros.title",
        label: "Retiros · título",
        help: "El título cuando se elige este filtro, y el de su columna en “Todas”.",
        type: "text",
        fallback: "Retiros",
        fallbackEn: "Retreats",
      },
      {
        key: "viajes.retiros.subtitle",
        label: "Retiros · bajada",
        help: "La frase en cursiva debajo del título.",
        type: "text",
        fallback: "Una experiencia de evolución profunda",
        fallbackEn: "An experience of deep evolution",
      },
      {
        key: "viajes.retiros.body",
        label: "Retiros · texto",
        help: "Los párrafos de presentación. Con “Todas” se ve sólo el primero. Deja una línea en blanco para separar un párrafo de otro.",
        type: "multiline",
        fallback: "Un retiro es un viaje de varios días en un lugar escogido por su belleza, su naturaleza y su energía. Es un proceso de exploración almática y cósmica, donde liberas los condicionamientos que limitan tu potencial y descubres nuevas dimensiones de tu ser.\n\nA lo largo de los días combinamos viajes ceremoniales, espacios de integración, descanso y prácticas complementarias, además de visitas a lugares de interés del destino. Cada retiro tiene su propio programa día a día.\n\nAlgunos están abiertos a nuevos viajeros y otros orientados a personas con experiencia ceremonial previa; en cada uno se indica a quién está dirigido. Los grupos son reducidos, y pueden ser mixtos, femeninos o masculinos.\n\nTrabajamos con la medicina desde un enfoque ceremonial, con dosis individualizadas y acompañamiento personalizado. Antes de participar completas un formulario confidencial de salud e intenciones y un consentimiento informado.\n\nEl valor incluye el alojamiento, la alimentación según el programa, la medicina y las ceremonias, el acompañamiento y la integración, y las actividades y traslados especificados. No incluye vuelos, seguro de viaje, gastos personales ni actividades fuera del programa.\n\nEl retiro debe estar pagado en su totalidad al menos un mes antes de su inicio, y puedes pagarlo en una o varias cuotas desde que te inscribes.\n\nLa integración es parte del viaje: después recibes orientaciones y un canal de comunicación para acompañar tu proceso.",
        fallbackEn: "A retreat is a journey of several days in a place chosen for its beauty, its nature, and its energy. It is a process of soul and cosmic exploration, where you release the conditioning that limits your potential and discover new dimensions of your being.\n\nOver the days we combine ceremonial journeys, integration spaces, rest, and complementary practices, along with visits to places of interest at the destination. Each retreat has its own day-by-day program.\n\nSome are open to new travelers and others are geared to people with previous ceremonial experience; each one states who it is for. Groups are small, and may be mixed, women-only, or men-only.\n\nWe work with the medicine from a ceremonial approach, with individualized doses and personal guidance. Before taking part you complete a confidential health and intentions form and an informed consent.\n\nThe price includes lodging, meals according to the program, the medicine and ceremonies, guidance and integration, and the activities and transfers specified. It does not include flights, travel insurance, personal expenses, or activities outside the program.\n\nThe retreat must be paid in full at least one month before it begins, and you can pay it in one or several installments from the moment you sign up.\n\nIntegration is part of the journey: afterwards you receive guidance and a communication channel to support your process.",
      },
      alignSlot("viajes.retiros", "Retiros", "left"),
      {
        key: "viajes.cierre.image",
        label: "Imagen de cierre",
        help: "La última imagen de la página, a pantalla completa, con la frase de cierre encima.",
        type: "image",
        fallback: IMAGES.almas,
        ratio: "16/9",
        maxPx: 1920,
        video: true,
      },
    ],
  },
  {
    id: "contenidos",
    title: "Contenidos",
    href: "/contenidos",
    slots: [
      {
        key: "contenidos.hero.image",
        label: "Imagen de portada",
        help: "Banner de arriba de la biblioteca de contenidos.",
        type: "image",
        fallback: IMAGES.almas,
        ratio: "16/9",
        maxPx: 1920,
      },
      {
        key: "contenidos.hero.title",
        label: "Título de portada",
        help: "El texto grande sobre el banner de Contenidos.",
        type: "text",
        fallback: "Contenidos",
      },
      {
        key: "contenidos.hero.subtitle",
        label: "Introducción de la portada",
        help: "El texto que aparece debajo del título de Contenidos. Es la introducción breve de la biblioteca.",
        type: "multiline",
        // Pedido de la organización (23/09,
        // docs/entregas/2026-09-23-feedback-org/CEJ_Correcciones_Contenidos.docx
        // §2): "Mantener el título CONTENIDOS e incorporar una introducción
        // breve". Es copy de la clienta, literal.
        fallback:
          "Los textos que encontrarás aquí están creados para ayudarte a profundizar en tu proceso, sostener la integración y avanzar en tu camino sobre ciertas bases fundamentales. Es requisito que todas las personas que participen en nuestras actividades revisen los contenidos disponibles.",
      },
      alignSlot("contenidos.hero.subtitle", "Introducción de la portada", "center"),
      {
        key: "contenidos.hero.overlay",
        label: "Mostrar el título sobre la portada",
        help: "Si lo destildas, el banner de Contenidos queda solo con la imagen: no se ven ni el título ni la bajada.",
        type: "boolean",
        fallback: "true",
      },
      // Las cinco tarjetas del índice de temas (pedido de la organización,
      // 08/10). Arrancan con fotos del sitio; el recorte es el mismo en todas
      // las pantallas para que el sujeto no quede cortado en una sí y en otra no.
      topicSlot("preparacion", "Preparación & Integración", IMAGES.homePromesas),
      topicSlot("salud", "Salud & Bienestar", IMAGES.portal2),
      topicSlot("evolucion", "Evolución & Conciencia", IMAGES.portal3),
      topicSlot("tecnologia", "Tecnología Humana", IMAGES.homeCierre),
      topicSlot("testimonios", "Testimonios", IMAGES.nosotrosProposito),
      {
        key: "contenidos.testimonios.video",
        label: "Video de testimonios",
        help: "El video que va arriba de los testimonios de texto, dentro del tema Testimonios de la biblioteca. Pesa hasta 8 MB: si es más largo, comprimilo antes de subirlo.",
        type: "image",
        fallback:
          "https://hwayqsgwoaznfqofsyly.supabase.co/storage/v1/object/public/site-assets/contenidos/viajeras-chilenas-v2.mp4",
        ratio: "16/9",
        maxPx: 1280,
        video: true,
      },
    ],
  },
  {
    id: "faqs",
    title: "Preguntas frecuentes",
    href: "/faqs",
    slots: [
      {
        key: "faqs.hero.image",
        label: "Imagen de portada",
        help: "Banner de arriba de la página de preguntas frecuentes.",
        type: "image",
        fallback: IMAGES.almas,
        ratio: "16/9",
        maxPx: 1920,
      },
      {
        key: "faqs.hero.title",
        label: "Título de portada",
        help: "El texto grande sobre el banner de Preguntas frecuentes.",
        type: "text",
        fallback: "Preguntas frecuentes",
      },
      {
        key: "faqs.hero.subtitle",
        label: "Bajada de portada",
        help: "La frase corta debajo del título de Preguntas frecuentes.",
        type: "text",
        fallback:
          "Lo que suelen preguntarnos antes de emprender el viaje.",
      },
      alignSlot("faqs.hero.subtitle", "Bajada de portada", "center"),
      {
        key: "faqs.hero.overlay",
        label: "Mostrar el título sobre la portada",
        help: "Si lo destildas, el banner queda solo con la imagen: no se ven ni el título ni la bajada.",
        type: "boolean",
        fallback: "true",
      },
      alignSlot("faqs.respuestas", "Respuestas", "left"),
    ],
  },
  {
    id: "cuenta",
    title: "Acceso",
    href: "/cuenta",
    slots: [
      {
        key: "cuenta.acceso.image",
        label: "Imagen de la pantalla de acceso",
        help: "La foto vertical que acompaña al formulario de ingreso y de registro. Es la misma en las dos pantallas. En el celular no se muestra: ahí queda solo el formulario.",
        type: "image",
        fallback: IMAGES.cuentaAcceso,
        // Vertical: en el diseño es una tarjeta alta al costado del formulario,
        // no un banner. El recorte del panel tiene que mostrarla así o la
        // clienta sube una apaisada y se recorta a la mitad.
        ratio: "9/16",
        maxPx: 1600,
      },
    ],
  },
  {
    id: "condiciones",
    title: "Condiciones",
    href: "/viajes",
    slots: [
      {
        key: "condiciones.cancelacion",
        label: "Política de cancelación",
        help: "Qué pasa si alguien no puede venir: hasta cuándo se devuelve, cuánto, si el cupo se puede transferir a otra fecha. Es la misma para todas las experiencias y se muestra en la página de cada una.",
        type: "multiline",
        // Sale vacía a propósito: el texto es de la clienta y no se inventa
        // (mismo criterio que las FAQs). Sin texto, la sección no se dibuja.
        fallback: "",
      },
      alignSlot("condiciones.cancelacion", "Política de cancelación", "left"),
    ],
  },
] as const satisfies readonly SlotGroup[];

export type SlotKey = (typeof SITE_GROUPS)[number]["slots"][number]["key"];

// El cast aplana la union de tuplas que infiere `as const`: sin el, `flatMap`
// intenta unificar cada grupo con el primero y falla por las keys literales.
export const SITE_SLOTS: readonly Slot[] = SITE_GROUPS.flatMap(
  (group) => group.slots as readonly Slot[]
);

const FALLBACKS = new Map(SITE_SLOTS.map((slot) => [slot.key, slot.fallback]));
const FALLBACKS_EN = new Map(
  SITE_SLOTS.map((slot) => [slot.key, slot.fallbackEn])
);

export function isSlotKey(value: unknown): value is SlotKey {
  return typeof value === "string" && FALLBACKS.has(value);
}

/**
 * Una sola lectura de todos los overrides por request, cacheada hasta que el
 * panel guarda (revalidateTag). Sin esto cada seccion consultaria la base.
 */
const readOverrides = unstable_cache(
  async (): Promise<Record<string, string>> => {
    const { data, error } = await createPublicClient()
      .from("site_content")
      .select("key, value");

    // Si la lectura falla el sitio sigue con los valores del repo.
    if (error || !data) return {};

    return Object.fromEntries(data.map((row) => [row.key, row.value]));
  },
  ["site-content"],
  { tags: [SITE_CONTENT_TAG] }
);

/**
 * El inglés de un slot de texto vive en la fila hermana `<key>.en`, sin
 * migración (docs/I18N.md §6). Sólo los `text` y `multiline`: una imagen o un
 * tilde son los mismos en los dos idiomas.
 */
export const EN_SUFFIX = ".en";

export function isTranslatable(slot: Slot): boolean {
  return slot.type === "text" || slot.type === "multiline";
}

const TRANSLATABLE = new Set(
  SITE_SLOTS.filter(isTranslatable).map((slot) => slot.key)
);

export type SiteContent = (key: SlotKey) => string;

/**
 * Devuelve el lector de contenido: `content("home.hero.title")` da el override
 * si existe y el valor del repo si no.
 *
 * En inglés, un slot de texto usa `<key>.en` si está cargado, después el
 * `fallbackEn` del registro, y si no cae al castellano (el override o el del
 * repo): la página nunca sale vacía.
 */
export async function getSiteContent(locale = "es"): Promise<SiteContent> {
  const overrides = await readOverrides();

  return (key) => {
    const es = overrides[key] ?? FALLBACKS.get(key) ?? "";
    if (locale !== "en" || !TRANSLATABLE.has(key)) return es;
    return overrides[key + EN_SUFFIX]?.trim() || FALLBACKS_EN.get(key) || es;
  };
}

/** Igual que `getSiteContent` pero expone tambien que slots estan editados. */
export async function getSiteOverrides(): Promise<Record<string, string>> {
  return readOverrides();
}
