"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

/**
 * La descripción de /viajes, que **sigue al filtro** de la cartelera (pedido
 * de la organización, 02/12): con «Sesiones» va el texto de Sesiones, con
 * «Retiros» el de Retiros, y con «Todas» —lo que se ve al entrar— los dos en
 * columnas (en el teléfono, uno debajo del otro).
 *
 * No comparte estado con `ExperienceFilter`: lee `?tipo=`, que el filtro
 * escribe con `history.replaceState`. Next sincroniza `useSearchParams` con
 * esas llamadas (el mismo mecanismo que `?categoria=` en `/contenidos`), así
 * que el párrafo cambia junto con las tarjetas sin levantar el estado a la
 * página, que es un Server Component.
 *
 * El texto es de la organización, literal, en `Viajes.intro.*`.
 */
const BLOCKS = ["sesiones", "retiros"] as const;
type Block = (typeof BLOCKS)[number];

const BY_TIPO: Record<string, Block> = {
  ceremonia: "sesiones",
  retiro: "retiros",
};

export function ExperienceIntro() {
  const tipo = useSearchParams().get("tipo");
  const only = tipo ? BY_TIPO[tipo] : undefined;
  const blocks = only ? [only] : BLOCKS;

  return (
    <div
      className={`mx-auto grid gap-12 md:gap-16 ${
        blocks.length > 1 ? "max-w-5xl md:grid-cols-2" : "max-w-2xl"
      }`}
    >
      {blocks.map((block) => (
        <IntroBlock key={block} block={block} />
      ))}
    </div>
  );
}

function IntroBlock({ block }: { block: Block }) {
  const t = useTranslations(`Viajes.intro.${block}`);
  const paragraphs = t.raw("paragraphs") as string[];

  return (
    <div>
      <h2 className="font-display text-headline-lg text-primary-container">{t("title")}</h2>
      <p className="mt-1 font-display text-lead italic text-primary-fixed-dim">
        {t("subtitle")}
      </p>
      <div className="mt-5 space-y-4 text-body-md leading-relaxed text-primary">
        {paragraphs.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>
    </div>
  );
}
