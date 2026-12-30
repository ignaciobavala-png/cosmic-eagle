"use client";

import { useState, useTransition } from "react";
import { REMINDER_VARS, type ReminderRow } from "@/lib/email/reminders";
import { saveReminder, sendReminderTest, type ReminderInput, type ReminderState } from "./actions";

const fieldClass =
  "w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary-fixed-dim focus:outline-none";

function Card({ row }: { row: ReminderRow }) {
  const [v, setV] = useState<ReminderInput>({
    enabled: row.enabled,
    days_before: row.days_before,
    subject: row.subject,
    body: row.body,
    subject_en: row.subject_en ?? "",
    body_en: row.body_en ?? "",
  });
  const [result, setResult] = useState<ReminderState | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof ReminderInput>(k: K, val: ReminderInput[K]) => {
    setV((p) => ({ ...p, [k]: val }));
    setResult(null);
  };
  const slot = row.slot as 1 | 2;

  return (
    <section className="glass-card rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg text-on-surface">Recordatorio {slot}</h2>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-on-surface">
          <input
            type="checkbox"
            checked={v.enabled}
            onChange={(e) => set("enabled", e.target.checked)}
            className="h-4 w-4 accent-[#e3c37d]"
          />
          Activo
        </label>
      </div>

      <label className="mb-4 flex items-center gap-3 text-sm text-on-surface">
        Se envía
        <input
          type="number"
          min={1}
          max={90}
          value={v.days_before}
          onChange={(e) => set("days_before", Number(e.target.value))}
          className={`${fieldClass} !w-20 text-center`}
        />
        días antes del evento
      </label>

      <div className="flex flex-col gap-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-on-surface">Asunto</label>
          <input className={fieldClass} value={v.subject} onChange={(e) => set("subject", e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-on-surface">Mensaje</label>
          <textarea rows={7} className={fieldClass} value={v.body} onChange={(e) => set("body", e.target.value)} />
        </div>
        <details className="rounded-lg border border-outline-variant p-3" open={Boolean(v.body_en)}>
          <summary className="cursor-pointer text-sm text-on-surface">
            Versión en inglés (para quien postuló desde el sitio en inglés)
          </summary>
          <div className="mt-3 flex flex-col gap-4">
            <input
              className={fieldClass}
              placeholder="Subject"
              value={v.subject_en}
              onChange={(e) => set("subject_en", e.target.value)}
            />
            <textarea
              rows={6}
              className={fieldClass}
              placeholder="Message"
              value={v.body_en}
              onChange={(e) => set("body_en", e.target.value)}
            />
          </div>
        </details>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => setResult(await saveReminder(slot, v)))}
          className="rounded-lg bg-primary-container px-5 py-2 text-sm font-medium text-on-primary transition-colors hover:bg-primary-fixed disabled:opacity-40"
        >
          {pending ? "Guardando…" : "Guardar"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => setResult(await sendReminderTest(slot, v, "es")))}
          className="rounded-lg border border-outline-variant px-4 py-2 text-sm text-on-surface hover:bg-surface-container disabled:opacity-40"
        >
          Prueba en español
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => setResult(await sendReminderTest(slot, v, "en")))}
          className="rounded-lg border border-outline-variant px-4 py-2 text-sm text-on-surface hover:bg-surface-container disabled:opacity-40"
        >
          Prueba en inglés
        </button>
        {result && (
          <span className={`text-sm ${result.ok ? "text-secondary" : "text-error"}`}>{result.message}</span>
        )}
      </div>
    </section>
  );
}

export function RemindersForm({ reminders }: { reminders: ReminderRow[] }) {
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="xl:col-span-2 rounded-2xl border border-outline-variant p-4 text-sm text-on-surface-variant">
        <p className="mb-2 text-on-surface">Puedes usar estas variables en el asunto y el mensaje:</p>
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {REMINDER_VARS.map((x) => (
            <li key={x.name}>
              <code className="text-primary-fixed-dim">{`{${x.name}}`}</code> — {x.desc}
            </li>
          ))}
        </ul>
        <p className="mt-2">
          Una línea en blanco separa párrafos y <code>**así**</code> deja el texto en negrita.
        </p>
      </div>
      {reminders.map((r) => (
        <Card key={r.slot} row={r} />
      ))}
    </div>
  );
}
