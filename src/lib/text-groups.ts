/**
 * Un texto que la organización carga como listas con títulos —copiado de un
 * Word, con viñetas `●`— partido en grupos:
 *
 *     Incluye:
 *     ●	Siete noches de alojamiento
 *     ●	Todas las comidas
 *     No incluye
 *     ●	Vuelos
 *
 * → `[{ title: "Incluye", items: [...] }, { title: "No incluye", items: [...] }]`
 *
 * Un renglón con viñeta (`●`, `•`, `-`, `*`, `·`) es un ítem; cualquier otro
 * renglón abre un grupo nuevo, y se le saca el `:` del final. Si el texto no
 * tiene ninguna viñeta devuelve `null`: es texto corrido y se muestra como tal.
 */
export type TextGroup = { title: string | null; items: string[] };

const BULLET = /^[●•\-*·]\s*/;

export function parseTextGroups(text: string | null | undefined): TextGroup[] | null {
  if (!text) return null;
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.some((line) => BULLET.test(line))) return null;

  const groups: TextGroup[] = [];
  for (const line of lines) {
    if (BULLET.test(line)) {
      const item = line.replace(BULLET, "").trim();
      if (!item) continue;
      if (groups.length === 0) groups.push({ title: null, items: [] });
      groups[groups.length - 1].items.push(item);
    } else {
      groups.push({ title: line.replace(/:\s*$/, ""), items: [] });
    }
  }
  return groups.filter((group) => group.items.length > 0 || group.title);
}
