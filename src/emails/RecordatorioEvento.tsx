import { rich, fill } from "@/lib/email/templates";
import { BaseLayout, CtaButton, Paragraph } from "./BaseLayout";

/**
 * Recordatorio antes del evento (10 y 2 días por defecto). El texto lo escribe
 * la organización en /admin/recordatorios; esto sólo le pone el marco y lo
 * manda en el idioma de la persona (`applications.locale`).
 */
export function RecordatorioEvento({
  vars,
  subject,
  body,
  url,
  button,
  locale = "es",
}: {
  vars: { nombre: string; viaje: string; fechas: string; dias: number };
  subject: string;
  body: string;
  url: string;
  /** Sin etiqueta, «Ver mi experiencia». */
  button?: string;
  locale?: "es" | "en";
}) {
  return (
    <BaseLayout preview={fill(subject, vars)} locale={locale}>
      {body
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p, i) => (
          <Paragraph key={i} preLine>
            {rich(p, vars)}
          </Paragraph>
        ))}
      <CtaButton href={url}>{button ?? (locale === "en" ? "View my experience" : "Ver mi experiencia")}</CtaButton>
    </BaseLayout>
  );
}

export default RecordatorioEvento;
