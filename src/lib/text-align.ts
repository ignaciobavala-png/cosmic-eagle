/**
 * La alineación de los párrafos editables, que la organización elige en
 * /admin/multimedia (slots `*.align`, tipo `choice`).
 */
export const TEXT_ALIGN_OPTIONS = [
  { value: "left", label: "Izquierda" },
  { value: "center", label: "Centrado" },
  { value: "right", label: "Derecha" },
  { value: "justify", label: "Justificado" },
] as const;

export type TextAlign = (typeof TEXT_ALIGN_OPTIONS)[number]["value"];

const CLASSES: Record<string, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
  // Con guiones: justificado sin ellos abre huecos entre palabras en el teléfono.
  justify: "text-justify hyphens-auto",
};

/** La clase de Tailwind. Un valor raro escrito a mano en la base cae a la izquierda. */
export function alignClass(value: string): string {
  return CLASSES[value] ?? CLASSES.left;
}
