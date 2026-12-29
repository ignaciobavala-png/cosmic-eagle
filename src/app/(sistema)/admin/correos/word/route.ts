import { createClient } from "@/lib/supabase/server";
import { getCopyOverrides } from "@/lib/email/copy-store";
import { EMAIL_TEMPLATES, getTemplateDef } from "@/lib/email/templates";
import { correosEnWord } from "@/lib/email/word";

/**
 * Descarga de los correos en .docx: todos, o uno con `?correo=<key>`. El guard
 * del layout del panel no alcanza a un route handler, así que se chequea acá.
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("No autorizado", { status: 401 });
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();
  if (!profile?.is_admin) return new Response("No autorizado", { status: 403 });

  const key = new URL(request.url).searchParams.get("correo");
  const defs = key ? [getTemplateDef(key)].filter((d) => d !== undefined) : EMAIL_TEMPLATES;
  if (!defs.length) return new Response("Ese correo no existe", { status: 404 });

  const correos = await Promise.all(
    defs.map(async (def) => ({ def, overrides: (await getCopyOverrides(def.key)) ?? {} }))
  );
  const { data: recordatorios } = key
    ? { data: null }
    : await supabase
        .from("event_reminders")
        .select("days_before, enabled, subject, body, subject_en, body_en")
        .order("slot");

  const archivo = await correosEnWord(correos, recordatorios ?? []);
  return new Response(new Uint8Array(archivo), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="correos-${key ?? "cosmic-eagle"}.docx"`,
      "Cache-Control": "no-store",
    },
  });
}
