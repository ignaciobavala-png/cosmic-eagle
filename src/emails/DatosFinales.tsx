import { copyFor, rich, fill, type CopyOverrides } from "@/lib/email/templates";
import { BaseLayout, Greeting, CtaButton, Paragraph, Title } from "./BaseLayout";

/**
 * Correo 11: información logística. Lo manda el cron unos días antes del viaje,
 * sólo si hay dirección o lista cargada.
 */
export function DatosFinales({
  nombre,
  viaje,
  cuando,
  donde,
  queLlevar,
  llegadas,
  url,
  copy,
  locale = "es",
}: {
  nombre: string;
  viaje: string;
  /** Fecha y hora ya formateadas. */
  cuando: string;
  donde: string | null;
  queLlevar: string | null;
  llegadas: string | null;
  url: string;
  copy?: CopyOverrides;
  /** Idioma de quien postuló (`applications.locale`). */
  locale?: "es" | "en";
}) {
  const k = copyFor("datos", copy, locale);
  const vars = { nombre, viaje };
  return (
    <BaseLayout preview={fill(k.preview, vars)} locale={locale}>
      <Title>{fill(k.title, vars)}</Title>

      <Greeting nombre={nombre} locale={locale} />

      <Paragraph preLine>{rich(k.intro, vars)}</Paragraph>

      {donde && (
        <Paragraph>
          <strong>{locale === "en" ? "Where:" : "Dónde:"}</strong> {donde}
        </Paragraph>
      )}

      <Paragraph>
        <strong>{locale === "en" ? "When:" : "Cuándo:"}</strong> {cuando}
      </Paragraph>

      {/* Los dos van con `preLine`: se cargan como lista desde el panel y sin
          eso salen en un renglón corrido. */}
      {llegadas && (
        <Paragraph preLine>
          <strong>{locale === "en" ? "Arrivals and departures:" : "Llegadas y salidas:"}</strong> {llegadas}
        </Paragraph>
      )}

      {queLlevar && (
        <Paragraph preLine>
          <strong>{locale === "en" ? "What to bring:" : "Qué llevar:"}</strong>
          {"\n"}
          {queLlevar}
        </Paragraph>
      )}

      <Paragraph preLine>{rich(k.outro, vars)}</Paragraph>

      <CtaButton href={url}>{fill(k.button, vars)}</CtaButton>
    </BaseLayout>
  );
}

export default DatosFinales;
