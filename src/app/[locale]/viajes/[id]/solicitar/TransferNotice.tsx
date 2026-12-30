"use client";

import { useActionState } from "react";
import { pillButton } from "@/components/forms/styles";
import { notifyTransfer, type TransferNoticeState } from "./actions";

/** «Informar mi transferencia»: avisa a la organización al instante, sin adjuntar nada. */
export function TransferNotice({
  tripId,
  applicationId,
  avisadoEl,
}: {
  tripId: string;
  applicationId: string;
  /** Fecha ya formateada del último aviso, o `null`. */
  avisadoEl: string | null;
}) {
  const [state, formAction, pending] = useActionState<TransferNoticeState>(
    notifyTransfer.bind(null, tripId, applicationId),
    { error: null }
  );

  return (
    <form action={formAction} className="mt-6 border-t border-white/[0.14] pt-6">
      <p className="text-small text-white/70">
        {avisadoEl
          ? `Recibimos tu aviso el ${avisadoEl}. Verificaremos la transferencia y te confirmaremos por correo.`
          : "Si ya realizaste la transferencia, puedes informarnos para que la verifiquemos."}
      </p>
      <button type="submit" disabled={pending} className={`mt-3 ${pillButton}`}>
        {pending ? "Enviando..." : avisadoEl ? "Informar nuevamente" : "Informar mi transferencia"}
      </button>
      {state.error && (
        <p className="mt-2 text-small text-[#ffb4a8]" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
