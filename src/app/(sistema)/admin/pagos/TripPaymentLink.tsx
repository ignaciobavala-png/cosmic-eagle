"use client";

import { useActionState, useState } from "react";
import { saveTripPaymentUrl } from "./actions";

export function TripPaymentLink({
  id,
  title,
  url,
}: {
  id: string;
  title: string;
  url: string | null;
}) {
  const [state, action, pending] = useActionState(saveTripPaymentUrl.bind(null, id), {
    error: null,
  });
  // Controlado: React 19 resetea el form después de la action.
  const [value, setValue] = useState(url ?? "");

  return (
    <form action={action}>
      <label htmlFor={`link-${id}`} className="mb-2 block font-display text-on-surface">
        {title}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={`link-${id}`}
          name="payment_url"
          type="url"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="https://encuadrado.com/…"
          className="min-w-0 flex-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary-fixed-dim focus:outline-none"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-primary-container px-4 py-2 text-sm font-medium text-on-primary transition-colors hover:bg-primary-fixed disabled:opacity-40"
        >
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
      {state.error && <p className="mt-2 text-sm text-error" role="alert">{state.error}</p>}
      {state.ok && <p className="mt-2 text-sm text-secondary" role="status">Guardado.</p>}
    </form>
  );
}
