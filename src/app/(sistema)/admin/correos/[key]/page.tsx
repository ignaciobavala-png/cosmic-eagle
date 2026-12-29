import Link from "next/link";
import { notFound } from "next/navigation";
import { getCopyOverrides } from "@/lib/email/copy-store";
import { getTemplateDef } from "@/lib/email/templates";
import { PREVIEWS } from "@/lib/email/previews";
import { EmailEditor } from "./EmailEditor";

export default async function AdminCorreoPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  const def = getTemplateDef(key);
  if (!def) notFound();

  const overrides = (await getCopyOverrides(key)) ?? {};
  const previews = Object.entries(PREVIEWS)
    .filter(([, p]) => p.template === key)
    .map(([id, p]) => ({ id, titulo: p.titulo }));

  return (
    <div>
      <Link
        href="/admin/correos"
        className="text-sm text-on-surface-variant hover:text-on-surface"
      >
        ← Mailing
      </Link>
      <h1 className="mb-1 mt-3 font-display text-2xl text-primary-fixed-dim sm:text-3xl">
        {def.code} {def.label}
      </h1>
      <p className="mb-2 text-sm text-on-surface-variant">
        <strong className="text-on-surface">Cuándo sale:</strong> {def.when}
      </p>
      <p className="mb-3 max-w-2xl text-sm text-on-surface-variant">
        Este texto es el mismo para todos los viajes y sesiones. Lo que guardes vale para los
        correos que salgan desde ahora; los ya enviados no cambian.
      </p>
      <a
        href={`/admin/correos/word?correo=${def.key}`}
        download
        className="mb-8 inline-block text-sm text-primary-fixed-dim hover:underline"
      >
        Descargar este correo en Word (con lo último guardado)
      </a>
      <EmailEditor def={def} overrides={overrides} previews={previews} />
    </div>
  );
}
