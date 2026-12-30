import { BaseLayout, CtaButton, Paragraph, Title } from "./BaseLayout";

/**
 * Correo INTERNO a la organización: entró una postulación o un formulario de
 * salud. **No lleva ningún dato de salud**: un correo se reenvía; el detalle se
 * ve en el panel, con sesión de admin.
 */
export function AvisoOrganizacion({
  titulo,
  nombre,
  email,
  viaje,
  url,
}: {
  titulo: string;
  nombre: string;
  email: string;
  viaje: string;
  url: string;
}) {
  return (
    <BaseLayout preview={`${titulo}: ${nombre} · ${viaje}`}>
      <Title>{titulo}</Title>
      <Paragraph>
        <strong>{nombre}</strong> ({email}) · <strong>{viaje}</strong>
      </Paragraph>
      <CtaButton href={url}>Ver la solicitud</CtaButton>
    </BaseLayout>
  );
}

export default AvisoOrganizacion;
