import { Body, Container, Head, Html, Img, Link, Preview, Text } from "react-email";

/**
 * El marco de TODOS los correos de la app.
 *
 * **Sin diseño, a propósito** (pedido de la organización, 01/12/2026): "mails
 * institucionales, sin diseño, volver a la base súper simple". Texto negro sobre
 * blanco, la tipografía del sistema, sin tarjetas, sin botones de color y sin
 * degradés. Un mail así se lee igual en cualquier cliente (Outlook, Gmail, modo
 * oscuro).
 *
 * **La única imagen es el logo del águila** (pedido de la organización,
 * 10/12/2026). Si el cliente bloquea imágenes queda el `alt` y el mail se lee
 * igual: el logo no lleva información.
 *
 * Los textos se editan desde /admin/correos; esto es sólo el marco.
 */

// Una sola paleta de grises/negro. El link va en azul de link clásico, que es lo
// que cualquier persona reconoce como "se puede tocar".
export const c = {
  text: "#222222",
  muted: "#666666",
  border: "#dddddd",
  link: "#0b57d0",
} as const;

export const font = {
  body: "Arial, Helvetica, sans-serif",
} as const;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmiceaglejourney.com";

/**
 * URL absoluta y **fija a producción**, no `SITE_URL`: un correo mandado desde
 * dev o desde un preview de Vercel tiene que mostrar el logo igual, y el cliente
 * de correo no llega a `localhost`. Es `public/logo.png` (914×267, oro sobre
 * transparente, se lee sobre el blanco del mail). Fuera del matcher del proxy.
 */
const LOGO_URL = "https://cosmiceaglejourney.com/logo.png";
const LOGO_WIDTH = 180;
const LOGO_HEIGHT = Math.round((LOGO_WIDTH * 267) / 914);

export function BaseLayout({
  preview,
  children,
  locale = "es",
}: {
  /** Idioma del correo: el del sitio en que navegaba la persona. */
  locale?: "es" | "en";
  /** Renglon que el cliente de correo muestra al lado del asunto. */
  preview: string;
  children: React.ReactNode;
}) {
  return (
    <Html lang={locale}>
      <Head>
        <meta name="color-scheme" content="light" />
        <meta name="supported-color-schemes" content="light" />
      </Head>
      <Preview>{preview}</Preview>
      <Body
        style={{
          margin: 0,
          padding: "24px 16px",
          backgroundColor: "#ffffff",
          color: c.text,
          fontFamily: font.body,
        }}
      >
        <Container style={{ maxWidth: "560px", margin: "0", textAlign: "left" }}>
          <Img
            src={LOGO_URL}
            width={LOGO_WIDTH}
            height={LOGO_HEIGHT}
            alt="Cosmic Eagle"
            style={{ display: "block", border: 0, margin: "0 0 28px" }}
          />
          {children}
          <Signature locale={locale} />
          <Text
            style={{
              margin: "24px 0 0",
              paddingTop: "12px",
              borderTop: `1px solid ${c.border}`,
              color: c.muted,
              fontSize: "12px",
              lineHeight: "18px",
              fontFamily: font.body,
            }}
          >
            Cosmic Eagle Journey ·{" "}
            <Link href={SITE_URL} style={{ color: c.muted }}>
              cosmiceaglejourney.com
            </Link>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

/** Titulo del mail: una línea en negrita, sin más. */
export function Title({ children }: { children: React.ReactNode }) {
  return (
    <Text
      style={{
        margin: "0 0 16px",
        color: c.text,
        fontSize: "18px",
        lineHeight: "26px",
        fontWeight: 700,
        fontFamily: font.body,
      }}
    >
      {children}
    </Text>
  );
}

/** Parrafo. Uno por parrafo: un solo `<Text>` con saltos los colapsa. */
export function Paragraph({
  children,
  /**
   * Conserva los saltos de linea del contenido (listas que la organización
   * carga en un campo de texto: qué llevar, datos de una cuenta). Gmail y
   * Outlook respetan `pre-line`; el peor caso es un renglón corrido.
   */
  preLine = false,
}: {
  children: React.ReactNode;
  preLine?: boolean;
}) {
  return (
    <Text
      style={{
        margin: "0 0 14px",
        color: c.text,
        fontSize: "15px",
        lineHeight: "24px",
        fontFamily: font.body,
        ...(preLine ? { whiteSpace: "pre-line" as const } : {}),
      }}
    >
      {children}
    </Text>
  );
}

/**
 * El "botón" es un link común en su propio renglón. Antes era un botón dorado
 * con tres capas de `bgcolor` para sobrevivir a Outlook; sin diseño no hace
 * falta nada de eso.
 */
export function CtaButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Text
      style={{
        margin: "0 0 18px",
        fontSize: "15px",
        lineHeight: "24px",
        fontFamily: font.body,
      }}
    >
      <Link href={href} style={{ color: c.link, textDecoration: "underline" }}>
        {children}
      </Link>
    </Text>
  );
}

/** «Hola, Camila:» / «Hi Camila,»; sin nombre, «Hola:» / «Hello,». */
export function Greeting({ nombre, locale = "es" }: { nombre: string; locale?: "es" | "en" }) {
  const n = nombre.trim();
  const text =
    locale === "en" ? (n ? `Hi ${n},` : "Hello,") : n ? `Hola, ${n}:` : "Hola:";
  return <Paragraph>{text}</Paragraph>;
}

/**
 * Firma institucional de **todos** los correos (protocolo del 29/12): sin
 * nombres de personas ni eslóganes. Va dentro del `BaseLayout` y no en cada
 * template para que ningún correo nuevo se la olvide.
 */
function Signature({ locale }: { locale: "es" | "en" }) {
  return (
    <Text
      style={{
        margin: "22px 0 0",
        color: c.text,
        fontSize: "15px",
        lineHeight: "24px",
        fontFamily: font.body,
      }}
    >
      {locale === "en" ? "Kind regards," : "Saludos,"}
      <br />
      {locale === "en" ? "Cosmic Eagle Team" : "Equipo Cosmic Eagle"}
    </Text>
  );
}
