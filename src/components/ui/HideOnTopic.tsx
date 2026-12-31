"use client";

import { useSearchParams } from "next/navigation";

/**
 * No dibuja lo de adentro cuando el tema de la URL es `topic`. En Testimonios
 * la organización pidió ver sólo la biblioteca, sin la portada arriba (30/12).
 */
export function HideOnTopic({
  topic,
  children,
}: {
  topic: string;
  children: React.ReactNode;
}) {
  return useSearchParams().get("categoria") === topic ? null : children;
}
