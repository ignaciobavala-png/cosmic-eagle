"use server";

import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email/resend";
import { EncuestaRespondida } from "@/emails/EncuestaRespondida";
import {
  IMPROVEMENTS,
  IMPROVEMENT_KEYS,
  INTENTIONS,
  NO_INTENTIONS,
  SAFETY,
  SATISFACTION,
  SURVEY_UI,
  type SurveyLocale,
} from "@/lib/survey";

export type SurveyFormState = { status: "idle" | "error" | "done" | "used"; error?: string };

function scale(value: FormDataEntryValue | null): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}

function yesNo(value: FormDataEntryValue | null): boolean | null {
  if (value === "si") return true;
  if (value === "no") return false;
  return null;
}

/**
 * Guarda una respuesta de la encuesta [9].
 *
 * Todo pasa por `submit_survey` (`security definer`): marca la invitación como
 * usada e inserta la respuesta **sin** ningún dato de la persona. Nadie tiene
 * INSERT directo sobre `survey_responses`, así que este action no puede
 * escribir otra cosa que lo que la función acepta. Ver la migración
 * 20261216120000.
 */
export async function submitSurvey(
  token: string,
  locale: SurveyLocale,
  _prev: SurveyFormState,
  formData: FormData
): Promise<SurveyFormState> {
  const ui = SURVEY_UI[locale];

  const firstTime = yesNo(formData.get("first_time"));
  const recommend = yesNo(formData.get("recommend"));
  const satisfaction = scale(formData.get("satisfaction"));
  const safety = scale(formData.get("safety"));
  const intentionsRaw = formData.get("intentions");
  // "none" = "No tenía intenciones específicas", que se guarda como null.
  const intentions = intentionsRaw === "none" ? null : scale(intentionsRaw);

  const picked = formData.getAll("improvements").map(String);
  const none = picked.includes("none");
  const improvements = picked.filter((k) => IMPROVEMENT_KEYS.includes(k));

  if (
    firstTime === null ||
    recommend === null ||
    satisfaction === null ||
    safety === null ||
    (intentionsRaw !== "none" && intentions === null) ||
    (!none && improvements.length === 0)
  ) {
    return { status: "error", error: ui.missing };
  }

  const comment = String(formData.get("comment") ?? "").trim().slice(0, 4000);

  const supabase = await createClient();
  // El nombre del viaje, para el aviso a la organización.
  const { data: invite } = await supabase.rpc("survey_invite", { p_token: token });
  const { data, error } = await supabase.rpc("submit_survey", {
    p_token: token,
    p_first_time: firstTime,
    p_satisfaction: satisfaction,
    p_intentions: intentions,
    p_safety: safety,
    p_recommend: recommend,
    // "Ninguno" gana: si alguien lo marca junto con otra, vale "Ninguno".
    p_improvements: none ? [] : improvements,
    p_comment: comment || null,
  });

  if (error) return { status: "error", error: ui.error };
  if (data === "used") return { status: "used" };
  if (data !== "ok") return { status: "error", error: ui.error };

  // Después de responderle a la persona: el aviso no la hace esperar.
  const viaje = invite?.[0]?.trip_title ?? "una experiencia";
  after(() =>
    notifyOrgSurvey({
      viaje,
      firstTime,
      satisfaction,
      intentions,
      safety,
      recommend,
      improvements: none ? [] : improvements,
      comment: comment || null,
    })
  );

  return { status: "done" };
}

const label = (scale: typeof SATISFACTION, value: number) =>
  scale.find((o) => o.value === value)?.label.es ?? String(value);

/**
 * Mail a la organización por cada respuesta (pedido del 16/12). **Sin nombre**:
 * la encuesta es anónima (ver `EncuestaRespondida`). Misma casilla que el aviso
 * de comprobante (`ORG_NOTIFY_EMAIL`, por defecto booking@). `sendEmail` nunca
 * lanza; si falla, la respuesta igual quedó guardada y se ve en el panel.
 */
async function notifyOrgSurvey(r: {
  viaje: string;
  firstTime: boolean;
  satisfaction: number;
  intentions: number | null;
  safety: number;
  recommend: boolean;
  improvements: string[];
  comment: string | null;
}) {
  const recipients = (process.env.ORG_NOTIFY_EMAIL ?? "booking@cosmiceaglejourney.com")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  if (!recipients.length) return;

  const resumen = [
    `Primera ceremonia: ${r.firstTime ? "Sí" : "No"}`,
    `Satisfacción: ${label(SATISFACTION, r.satisfaction)}`,
    `Intenciones: ${r.intentions === null ? NO_INTENTIONS.es : label(INTENTIONS, r.intentions)}`,
    `Seguridad y cuidado: ${label(SAFETY, r.safety)}`,
    `Lo recomendaría: ${r.recommend ? "Sí" : "No"}`,
  ];
  const mejorar = r.improvements.length
    ? r.improvements
        .map((k) => IMPROVEMENTS.find((i) => i.key === k)?.label.es.replace(/\.$/, "") ?? k)
        .join(", ")
    : "Ninguno";

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cosmic-eagle.vercel.app";
  for (const to of recipients) {
    await sendEmail({
      to,
      subject: `Nueva respuesta de la encuesta · ${r.viaje}`,
      react: EncuestaRespondida({
        viaje: r.viaje,
        resumen,
        mejorar,
        comentario: r.comment,
        url: `${siteUrl}/admin/encuestas`,
      }),
    });
  }
}
