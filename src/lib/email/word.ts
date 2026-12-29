import "server-only";
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { EN_PREFIX, copyFor, type TemplateDef } from "./templates";

/**
 * Los correos en un documento de Word, para leerlos y corregirlos fuera del
 * panel. Van los textos (lo que se puede editar), no el diseño: cada uno con su
 * nombre de campo, en español y en inglés. Las `{variables}` quedan escritas tal
 * cual, para que se puedan pegar de vuelta en el editor.
 */

export type CorreoParaWord = { def: TemplateDef; overrides: Record<string, string> };
export type RecordatorioParaWord = {
  days_before: number;
  enabled: boolean;
  subject: string;
  body: string;
  subject_en: string | null;
  body_en: string | null;
};

/** `**así**` sale en negrita; cada salto de línea, en su párrafo. */
function parrafos(texto: string): Paragraph[] {
  return texto.split("\n").map(
    (linea) =>
      new Paragraph({
        children: linea
          .split("**")
          .map((parte, i) => new TextRun({ text: parte, bold: i % 2 === 1 })),
      })
  );
}

const titulo = (text: string, heading: (typeof HeadingLevel)[keyof typeof HeadingLevel]) =>
  new Paragraph({ text, heading, spacing: { before: 240, after: 120 } });

const etiqueta = (text: string) =>
  new Paragraph({
    spacing: { before: 160 },
    children: [new TextRun({ text, size: 18, color: "755C21", bold: true })],
  });

type Idioma = "es" | "en";
const AMBOS: Idioma[] = ["es", "en"];

function seccionCorreo({ def, overrides }: CorreoParaWord, idiomas: Idioma[]): Paragraph[] {
  const es = copyFor(def.key, overrides, "es");
  const en = copyFor(def.key, overrides, "en");
  const editados = def.fields.some((f) => overrides[f.key] || overrides[EN_PREFIX + f.key]);

  return [
    titulo(`${def.code} ${def.label}`, HeadingLevel.HEADING_1),
    new Paragraph(`Cuándo sale: ${def.when}`),
    new Paragraph(editados ? "Tiene textos editados en el panel." : "Con los textos originales."),
    ...idiomas.flatMap((idioma) => [
      titulo(idioma === "es" ? "Español" : "Inglés", HeadingLevel.HEADING_2),
      ...def.fields.flatMap((f) => [
        etiqueta(f.hint ? `${f.label} — ${f.hint}` : f.label),
        ...parrafos((idioma === "es" ? es : en)[f.key]),
      ]),
    ]),
  ];
}

function seccionRecordatorio(r: RecordatorioParaWord, idiomas: Idioma[]): Paragraph[] {
  const es = [
    titulo("Español", HeadingLevel.HEADING_2),
    etiqueta("Asunto"),
    ...parrafos(r.subject),
    etiqueta("Mensaje"),
    ...parrafos(r.body),
  ];
  const en = [
    titulo("Inglés", HeadingLevel.HEADING_2),
    etiqueta("Asunto"),
    ...parrafos(r.subject_en ?? "(sin texto en inglés)"),
    etiqueta("Mensaje"),
    ...parrafos(r.body_en ?? "(sin texto en inglés)"),
  ];
  return [
    titulo(`Recordatorio — ${r.days_before} días antes`, HeadingLevel.HEADING_1),
    new Paragraph(r.enabled ? "Activo." : "Desactivado: hoy no se envía."),
    ...(idiomas.includes("es") ? es : []),
    ...(idiomas.includes("en") ? en : []),
  ];
}

export function correosEnWord(
  correos: CorreoParaWord[],
  recordatorios: RecordatorioParaWord[] = [],
  idiomas: Idioma[] = AMBOS
): Promise<Buffer> {
  const doc = new Document({
    styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
    sections: [
      {
        children: [
          titulo("Correos de Cosmic Eagle Journey", HeadingLevel.TITLE),
          new Paragraph(
            "Las palabras entre llaves (como {nombre}) se reemplazan solas al enviar. Cambiar este documento no cambia los correos: eso se hace en el panel, en Mailing."
          ),
          ...correos.flatMap((c) => seccionCorreo(c, idiomas)),
          ...recordatorios.flatMap((r) => seccionRecordatorio(r, idiomas)),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}
