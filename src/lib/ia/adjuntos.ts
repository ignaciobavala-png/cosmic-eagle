/**
 * Lo que comparten el clip del chat (browser) y las herramientas de adjuntos
 * (servidor, `file-tools.ts`): dónde sube cada tipo y cómo se escribe la línea
 * que le avisa al modelo que hay un archivo. Sin `server-only`: lo importa
 * `ChatInterface`.
 */

/** Dónde sube el clip cada tipo. Las escrituras son sólo admin por RLS. */
export const ADJUNTO_AUDIO = { bucket: "site-assets", folder: "articles/audio" } as const;
export const ADJUNTO_IMAGEN = { bucket: "trip-images", folder: "ia" } as const;

/**
 * Topes de los buckets (`file_size_limit`): `site-assets` 8MB desde la
 * migración del video (27/08); `trip-images` 5MB. Se chequean en el browser para
 * avisar con claridad antes de subir: el bucket igual lo rechazaría.
 */
export const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGEN_BYTES = 5 * 1024 * 1024;

export type AdjuntoTipo = "audio" | "imagen";

/** `[Adjunto: «nombre.mp3» · audio · 5,6 MB · ruta: site-assets/articles/audio/<uuid>.m4a]` */
export function lineaAdjunto(a: { nombre: string; tipo: AdjuntoTipo; bytes: number; ruta: string }) {
  const mb = (a.bytes / 1024 / 1024).toLocaleString("es-AR", { maximumFractionDigits: 1 });
  const nombre = a.nombre.replace(/[«»\]\n]/g, "");
  return `[Adjunto: «${nombre}» · ${a.tipo} · ${mb} MB · ruta: ${a.ruta}]`;
}

export const LINEA_ADJUNTO_RE = /^\[Adjunto: «([^»]*)» · (audio|imagen) · ([^·]+) · ruta: ([^\]\s]+)\]$/;
