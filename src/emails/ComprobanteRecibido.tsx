import { BaseLayout, CtaButton, Paragraph, Title } from "./BaseLayout";

/**
 * Correo INTERNO: avisa a la organización que alguien subió un comprobante de
 * pago. Lo dispara `uploadPaymentProof`, al lado del aviso de la campanita que
 * escribe el trigger `private.notify_payment_proof`.
 *
 * Existe porque el comprobante es la única señal de que hay plata por
 * verificar (transferencias y Encuadrado no avisan nada, ver docs/PAGOS.md) y
 * la campanita sólo se ve entrando al panel.
 *
 * **No lleva el archivo ni un link a él**: el bucket `comprobantes` es privado
 * y un mail se reenvía. El botón lleva a la solicitud, donde se abre con link
 * firmado y sesión de admin.
 */
export function ComprobanteRecibido({
  nombre,
  email,
  viaje,
  estadoPago,
  montos,
  nota,
  url,
}: {
  nombre: string;
  email: string;
  viaje: string;
  /** La etiqueta del estado de pago ANTES de verificar: "Sin pagar", "Reserva pagada". */
  estadoPago: string;
  /** "Total USD 900 · reserva USD 450 · registrado USD 0", ya formateado. */
  montos: string;
  nota: string | null;
  url: string;
}) {
  const asunto = `Comprobante de pago: ${nombre} · ${viaje}`;
  return (
    <BaseLayout preview={asunto}>
      <Title>Llegó un comprobante de pago</Title>
      <Paragraph>
        <strong>{nombre}</strong> ({email}) subió un comprobante para{" "}
        <strong>{viaje}</strong>.
      </Paragraph>
      <Paragraph>
        Estado del pago hoy: {estadoPago}
        <br />
        {montos}
      </Paragraph>
      {nota && <Paragraph preLine>Nota de la persona: {nota}</Paragraph>}
      <Paragraph>
        El pago todavía no está registrado: verificalo en la cuenta y marcalo
        desde la solicitud.
      </Paragraph>
      <CtaButton href={url}>Ver la solicitud</CtaButton>
      <Paragraph>
        <span style={{ fontSize: "12px", color: "#8a8478" }}>
          Aviso automático del sitio. También quedó en la campanita del panel.
        </span>
      </Paragraph>
    </BaseLayout>
  );
}

export default ComprobanteRecibido;
