"use client";

import { useActionState, useState } from "react";
import {
  fieldHint,
  fieldInput,
  formError,
  panelDivider,
  panelTitle,
  submitButton,
} from "@/components/forms/styles";
import {
  IMPROVEMENTS,
  INTENTIONS,
  NO,
  NO_INTENTIONS,
  NONE,
  Q_COMMENT,
  Q_COMMENT_HINT,
  Q_FIRST_TIME,
  Q_IMPROVEMENTS,
  Q_IMPROVEMENTS_HINT,
  Q_INTENTIONS,
  Q_RECOMMEND,
  Q_SAFETY,
  Q_SATISFACTION,
  SAFETY,
  SATISFACTION,
  SURVEY_UI,
  YES,
  type SurveyLocale,
} from "@/lib/survey";
import { submitSurvey, type SurveyFormState } from "./actions";

const optionLabel = "flex cursor-pointer items-start gap-3 text-white/90";
const control = "mt-1 h-4 w-4 shrink-0 accent-[#f9d78f]";

function Question({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className={`flex flex-col gap-2.5 border-b py-6 first:pt-0 last:border-0 ${panelDivider}`}>
      <legend className={`mb-3 ${panelTitle}`}>{title}</legend>
      {hint && <p className={`-mt-1 mb-1 ${fieldHint}`}>{hint}</p>}
      {children}
    </fieldset>
  );
}

function Radios({
  name,
  options,
}: {
  name: string;
  options: { value: string; label: string }[];
}) {
  return (
    <>
      {options.map((o) => (
        <label key={o.value} className={optionLabel}>
          <input type="radio" name={name} value={o.value} required className={control} />
          {o.label}
        </label>
      ))}
    </>
  );
}

/**
 * Las siete preguntas de la organización, en el orden y con el texto del
 * documento (`src/lib/survey.ts`). Las seis primeras son obligatorias; el
 * server action las vuelve a exigir.
 */
export function SurveyForm({ token, locale }: { token: string; locale: SurveyLocale }) {
  const ui = SURVEY_UI[locale];
  const [state, formAction, pending] = useActionState<SurveyFormState, FormData>(
    submitSurvey.bind(null, token, locale),
    { status: "idle" }
  );

  // "Ninguno." excluye al resto y al revés: marcar uno desmarca el otro lado.
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const toggle = (key: string, on: boolean) =>
    setPicked((prev) => {
      if (key === "none") return on ? new Set(["none"]) : new Set();
      const next = new Set(prev);
      next.delete("none");
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  if (state.status === "done" || state.status === "used") {
    return (
      <div className="py-6 text-center">
        <h2 className={panelTitle}>
          {state.status === "done" ? ui.thanksTitle : ui.answeredTitle}
        </h2>
        {state.status === "used" && <p className="mt-3 text-white/75">{ui.answeredBody}</p>}
      </div>
    );
  }

  const yesNo = [
    { value: "si", label: YES[locale] },
    { value: "no", label: NO[locale] },
  ];
  const fromScale = (s: typeof SATISFACTION) =>
    s.map((o) => ({ value: String(o.value), label: o.label[locale] }));

  return (
    <form action={formAction}>
      <Question title={Q_FIRST_TIME[locale]}>
        <Radios name="first_time" options={yesNo} />
      </Question>

      <Question title={Q_SATISFACTION[locale]}>
        <Radios name="satisfaction" options={fromScale(SATISFACTION)} />
      </Question>

      <Question title={Q_INTENTIONS[locale]}>
        <Radios
          name="intentions"
          options={[...fromScale(INTENTIONS), { value: "none", label: NO_INTENTIONS[locale] }]}
        />
      </Question>

      <Question title={Q_SAFETY[locale]}>
        <Radios name="safety" options={fromScale(SAFETY)} />
      </Question>

      <Question title={Q_RECOMMEND[locale]}>
        <Radios name="recommend" options={yesNo} />
      </Question>

      <Question title={Q_IMPROVEMENTS[locale]} hint={Q_IMPROVEMENTS_HINT[locale]}>
        {[...IMPROVEMENTS.slice(0, -1), { key: "none", label: NONE }, IMPROVEMENTS.at(-1)!].map(
          (o) => (
            <label key={o.key} className={optionLabel}>
              <input
                type="checkbox"
                name="improvements"
                value={o.key}
                checked={picked.has(o.key)}
                onChange={(e) => toggle(o.key, e.target.checked)}
                className={control}
              />
              {o.label[locale]}
            </label>
          )
        )}
      </Question>

      <Question title={Q_COMMENT[locale]} hint={Q_COMMENT_HINT[locale]}>
        <textarea name="comment" rows={5} maxLength={4000} className={fieldInput} />
      </Question>

      {state.status === "error" && <p className={`mt-2 ${formError}`}>{state.error}</p>}

      <button type="submit" disabled={pending} className={`mt-4 ${submitButton}`}>
        {pending ? ui.sending : ui.submit}
      </button>
    </form>
  );
}
