import { BaseLayout, Paragraph, Title } from "./BaseLayout";

/**
 * Mensaje libre del equipo a un grupo de personas del CRM (14/10). El texto lo
 * escribe Estela o Sofía en `/admin/crm`; la plantilla solo pone el marco de la
 * marca, el saludo por nombre y la nota de por qué les llega.
 *
 * `preLine` en el cuerpo: respeta los saltos de línea y los párrafos que tipeó
 * quien escribe.
 */
export function MensajeEquipo({
  nombre,
  asunto,
  mensaje,
  locale = "es",
}: {
  nombre: string;
  asunto: string;
  mensaje: string;
  /** Idioma de quien lo recibe: cambia el saludo y la nota del pie. */
  locale?: "es" | "en";
}) {
  const en = locale === "en";
  return (
    <BaseLayout preview={asunto} locale={locale}>
      <Title>{asunto}</Title>
      <Paragraph>{en ? "Hi" : "Hola"} {nombre},</Paragraph>
      <Paragraph preLine>{mensaje}</Paragraph>
      <Paragraph>
        <span style={{ fontSize: "12px", color: "#8a8478" }}>
          {en
            ? "You are receiving this email because you have an account at Cosmic Eagle Journey. If you would rather not receive more messages, just reply to this email."
            : "Recibes este correo porque tienes una cuenta en Cosmic Eagle Journey. Si prefieres no recibir más mensajes, respóndenos a este correo."}
        </span>
      </Paragraph>
    </BaseLayout>
  );
}

export default MensajeEquipo;
