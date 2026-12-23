export type Piece = { keyword: boolean; text: string };

/** "alma, conciencia" → ["alma", "conciencia"]: así las carga la clienta. */
export function parseKeywords(value: string): string[] {
  return value.split(/[,\n]/).map((word) => word.trim()).filter(Boolean);
}

/** Parte un texto en párrafos: los separa una línea en blanco. */
export function parseParagraphs(value: string): string[] {
  return value.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

/**
 * Parte los párrafos en texto común y frases resaltadas. Sólo se marca la
 * **primera** aparición de cada frase: "conciencia" vuelve a aparecer más
 * adelante y ahí es texto común. Una frase que no está en el texto se ignora.
 */
export function highlight(
  paragraphs: readonly string[],
  keywords: readonly string[]
): Piece[][] {
  // Sin frases, el patrón vacío partiría el texto letra por letra.
  if (!keywords.length) return paragraphs.map((text) => [{ keyword: false, text }]);

  // Las frases largas primero: si "conciencia" se probara antes que una frase
  // que la contenga, la alternancia cortaria por la corta.
  const ordered = [...keywords].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`(${ordered.map(escapeRegExp).join("|")})`, "gi");
  const known = new Set(keywords.map((k) => k.toLowerCase()));
  const seen = new Set<string>();

  return paragraphs.map((paragraph) => {
    const pieces: Piece[] = [];

    for (const text of paragraph.split(pattern)) {
      if (!text) continue;

      const key = text.toLowerCase();
      const keyword = known.has(key) && !seen.has(key);
      if (keyword) seen.add(key);

      const last = pieces[pieces.length - 1];
      if (!keyword && last && !last.keyword) last.text += text;
      else pieces.push({ keyword, text });
    }

    return pieces;
  });
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
