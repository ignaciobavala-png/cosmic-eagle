import { rich, fill } from "@/lib/email/templates";
import { BaseLayout, CtaButton, Paragraph } from "./BaseLayout";

/**
 * Recordatorio antes del evento (10 y 2 días por defecto). El texto lo escribe
 * la organización en /admin/recordatorios; esto sólo le pone el marco.
 *
 * No se guarda el idioma de cada persona, así que el correo lleva las dos
 * versiones: español primero y, si está cargada, la de inglés debajo.
 */
export function RecordatorioEvento({
  vars,
  subject,
  body,
  bodyEn,
  url,
}: {
  vars: { nombre: string; viaje: string; fechas: string; dias: number };
  subject: string;
  body: string;
  bodyEn?: string | null;
  url: string;
}) {
  const blocks = (text: string) =>
    text
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p, i) => (
        <Paragraph key={i} preLine>
          {rich(p, vars)}
        </Paragraph>
      ));

  return (
    <BaseLayout preview={fill(subject, vars)}>
      {blocks(body)}
      <CtaButton href={url}>Ver mi viaje</CtaButton>
      {bodyEn?.trim() && (
        <>
          <Paragraph>— — —</Paragraph>
          {blocks(bodyEn)}
          <CtaButton href={url}>View my trip</CtaButton>
        </>
      )}
    </BaseLayout>
  );
}

export default RecordatorioEvento;
