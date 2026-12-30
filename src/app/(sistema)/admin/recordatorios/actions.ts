"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email/resend";
import { fill } from "@/lib/email/templates";
import { RecordatorioEvento } from "@/emails/RecordatorioEvento";
import { REMINDER_VARS } from "@/lib/email/reminders";

export type ReminderState = { ok: boolean; message: string };

export type ReminderInput = {
  enabled: boolean;
  days_before: number;
  subject: string;
  body: string;
  subject_en: string;
  body_en: string;
};

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();
  if (!profile?.is_admin) return null;
  return { supabase, userId: user.id, email: user.email ?? null };
}

/** Variables que el texto usa y que el sistema no conoce (un `{typo}` saldría literal). */
function unknownVars(text: string) {
  const known = new Set<string>(REMINDER_VARS.map((v) => v.name));
  return [...new Set([...text.matchAll(/\{([a-zA-Z]+)\}/g)].map((m) => m[1]))].filter(
    (n) => !known.has(n)
  );
}

export async function saveReminder(slot: 1 | 2, input: ReminderInput): Promise<ReminderState> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, message: "No tienes permiso para hacer esto." };

  const days = Math.trunc(Number(input.days_before));
  if (!Number.isFinite(days) || days < 1 || days > 90) {
    return { ok: false, message: "Los días tienen que estar entre 1 y 90." };
  }
  const subject = input.subject.trim();
  const body = input.body.replace(/\r\n/g, "\n").trim();
  if (!subject || !body) return { ok: false, message: "El asunto y el mensaje no pueden quedar vacíos." };
  if (subject.length > 200 || body.length > 4000) return { ok: false, message: "El texto es demasiado largo." };

  const subjectEn = input.subject_en.trim() || null;
  const bodyEn = input.body_en.replace(/\r\n/g, "\n").trim() || null;
  // El inglés va completo o no va: un correo con asunto en inglés y mensaje
  // vacío (o al revés) sale mezclado.
  if (Boolean(subjectEn) !== Boolean(bodyEn)) {
    return { ok: false, message: "La versión en inglés necesita asunto y mensaje, o ninguno de los dos." };
  }

  const bad = unknownVars([subject, body, subjectEn ?? "", bodyEn ?? ""].join(" "));
  if (bad.length) {
    return {
      ok: false,
      message: `Hay variables que no existen: ${bad.map((b) => `{${b}}`).join(", ")}. Usa {nombre}, {viaje}, {fechas} o {dias}.`,
    };
  }

  const { error } = await admin.supabase
    .from("event_reminders")
    .update({
      enabled: input.enabled,
      days_before: days,
      subject,
      body,
      subject_en: subjectEn,
      body_en: bodyEn,
      updated_by: admin.userId,
      updated_at: new Date().toISOString(),
    })
    .eq("slot", slot);
  if (error) return { ok: false, message: `No se pudo guardar: ${error.message}` };

  revalidatePath("/admin/recordatorios");
  return { ok: true, message: "Guardado." };
}

/** Manda el recordatorio, con datos de ejemplo, al correo del admin que lo pide. */
export async function sendReminderTest(
  slot: 1 | 2,
  input: ReminderInput,
  locale: "es" | "en" = "es"
): Promise<ReminderState> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, message: "No tienes permiso para hacer esto." };
  if (!admin.email) return { ok: false, message: "Tu usuario no tiene correo." };

  const vars = {
    nombre: "Ana",
    viaje: "Sesión Cósmica de ejemplo",
    fechas: "12 de diciembre",
    dias: Math.max(1, Math.trunc(Number(input.days_before)) || 1),
  };
  const en = locale === "en";
  if (en && (!input.subject_en.trim() || !input.body_en.trim())) {
    return { ok: false, message: "Falta cargar el asunto y el mensaje en inglés." };
  }
  const subject = en ? input.subject_en : input.subject;
  const result = await sendEmail({
    to: admin.email,
    subject: `[${en ? "Test" : "Prueba"}] ${fill(subject, vars)}`,
    react: RecordatorioEvento({
      vars,
      subject,
      button:
        slot === 2 ? (en ? "View arrival details" : "Ver detalles de llegada") : undefined,
      body: en ? input.body_en : input.body,
      locale,
      url: `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmiceaglejourney.com"}${en ? "/en" : ""}/cuenta`,
    }),
  });
  if (result.ok) return { ok: true, message: `Te lo mandamos a ${admin.email}.` };
  if (result.reason === "not_configured") return { ok: false, message: "El envío de correos no está configurado en este entorno." };
  return { ok: false, message: `No salió: ${result.error ?? "error desconocido"}.` };
}
