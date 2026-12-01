"use client";

import {
  FieldError,
  RequiredLegend,
  RequiredMark,
  ValidatedForm,
} from "@/components/forms/validation";
import { useActionState } from "react";
import {
  NumberInput,
  YesNoQuestion,
  inputClass,
  labelClass,
} from "@/components/forms/fields";
import { panel, panelTitle, submitButton } from "@/components/forms/styles";
import { submitHealthForm, type HealthFormState } from "./actions";

export function HealthForm({
  tripId,
  applicationId,
}: {
  tripId: string;
  applicationId: string;
}) {
  const [state, formAction, pending] = useActionState<HealthFormState, FormData>(
    submitHealthForm.bind(null, tripId, applicationId),
    { error: null }
  );

  return (
    <ValidatedForm
      action={formAction}
      className={`flex max-w-2xl flex-col gap-2 p-6 md:p-8 ${panel}`}
    >
      <h2 className={`mb-1 ${panelTitle}`}>Tus datos</h2>
      <RequiredLegend />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
        <div className="flex flex-col gap-1.5">
          <label className={labelClass}>
            Edad
            <RequiredMark />
          </label>
          <NumberInput name="age" required />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className={labelClass}>
            Altura
            <RequiredMark />
          </label>
          <input name="height" type="text" placeholder="1.70m" required className={inputClass} />
          <FieldError name="height" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className={labelClass}>
            Peso
            <RequiredMark />
          </label>
          <input name="weight" type="text" placeholder="65kg" required className={inputClass} />
          <FieldError name="weight" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className={labelClass}>
            País de origen
            <RequiredMark />
          </label>
          <input name="country" type="text" required className={inputClass} />
          <FieldError name="country" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className={labelClass}>
            Ocupación
            <RequiredMark />
          </label>
          <input name="occupation" type="text" required className={inputClass} />
          <FieldError name="occupation" />
        </div>
      </div>

      <h2 className={`mb-1 mt-4 ${panelTitle}`}>Salud y contención</h2>
      <p className="mb-2 text-xs text-white/55">
        Esta información es confidencial y sólo la revisa el equipo médico y de
        contención. Sirve para preparar la ceremonia y acompañarte mejor.
      </p>

      <YesNoQuestion
        name="health_condition"
        label="¿Tienes alguna condición de salud física o mental?"
      />
      <YesNoQuestion
        name="trauma"
        label="¿Atravesaste algún evento traumático relevante?"
      />
      <YesNoQuestion
        name="substance_use"
        label="¿Consumes medicación, alcohol u otras sustancias regularmente?"
      />
      <YesNoQuestion
        name="stress_anxiety"
        label="¿Sufres de estrés o ansiedad con frecuencia?"
      />
      <YesNoQuestion
        name="allergies"
        label="¿Tienes alergias alimentarias o a medicamentos?"
      />
      <YesNoQuestion
        name="spiritual_practice"
        label="¿Tienes una práctica espiritual o de meditación activa?"
      />
      <YesNoQuestion
        name="first_time_plants"
        detailName="plants_detail"
        label="¿Es tu primera vez trabajando con plantas maestras?"
      />
      <YesNoQuestion
        name="has_themes"
        detailName="themes_detail"
        label="¿Hay temas específicos que te gustaría trabajar en la ceremonia?"
      />
      <YesNoQuestion
        name="fears"
        label="¿Tienes miedos particulares respecto a la experiencia?"
      />

      <div className="flex flex-col gap-1.5 py-4">
        <label className={labelClass}>Comentario adicional (opcional)</label>
        <textarea name="comment" rows={3} className={inputClass} />
      </div>

      {state.error && (
        <p className="text-small text-[#ffb4a8]" role="alert">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className={`mt-4 ${submitButton}`}
      >
        {pending ? "Enviando..." : "Enviar formulario"}
      </button>
    </ValidatedForm>
  );
}
