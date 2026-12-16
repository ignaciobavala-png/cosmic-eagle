import { BaseLayout, CtaButton, Paragraph, Title } from "./BaseLayout";

/**
 * Correo INTERNO: avisa a la organización que llegó una respuesta de la
 * encuesta de experiencia (correo [9]). Lo dispara `submitSurvey`.
 *
 * **No dice quién respondió, y no tiene que decirlo.** La encuesta promete en
 * su encabezado que es anónima (texto de la organización), y la base guarda la
 * respuesta sin ningún dato de la persona. Se decidió así el 16/12: la
 * organización pidió "Tal persona contestó la encuesta" y se eligió el aviso
 * sin nombre para no romper esa promesa.
 */
export function EncuestaRespondida({
  viaje,
  resumen,
  mejorar,
  comentario,
  url,
}: {
  viaje: string;
  /** Las respuestas cerradas, una por renglón, ya en texto. */
  resumen: string[];
  /** Aspectos marcados en la 6, o "Ninguno". */
  mejorar: string;
  comentario: string | null;
  url: string;
}) {
  const asunto = `Nueva respuesta de la encuesta · ${viaje}`;
  return (
    <BaseLayout preview={asunto}>
      <Title>Llegó una respuesta de la encuesta</Title>
      <Paragraph>
        Alguien que participó en <strong>{viaje}</strong> respondió la encuesta de experiencia.
        La encuesta es anónima, así que no sabemos quién fue.
      </Paragraph>
      <Paragraph preLine>{resumen.join("\n")}</Paragraph>
      <Paragraph preLine>
        <strong>Qué mejorar:</strong> {mejorar}
      </Paragraph>
      {comentario && (
        <Paragraph preLine>
          <strong>Comentario:</strong>
          {"\n"}
          {comentario}
        </Paragraph>
      )}
      <CtaButton href={url}>Ver todas las respuestas</CtaButton>
    </BaseLayout>
  );
}

export default EncuestaRespondida;
