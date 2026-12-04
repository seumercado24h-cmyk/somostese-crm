"use client";
import { useActionState, useEffect, useRef } from "react";
import { addInteraction } from "@/modules/commercial/companies";
import { Field } from "@/components/ui/field";
import { NativeSelect, Textarea, Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { INTERACTION_TYPES } from "@/lib/validation/commercial";
import type { FormState } from "@/lib/validation/form-state";

/** Registro rápido no histórico (ligação, WhatsApp, reunião, anotação…). */
export function InteractionForm({ companyId, leadId, opportunityId }: { companyId?: string | null; leadId?: string | null; opportunityId?: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(addInteraction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  const fe = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} noValidate className="grid gap-3 sm:grid-cols-[180px_1fr]">
      <input type="hidden" name="companyId" value={companyId ?? ""} />
      <input type="hidden" name="leadId" value={leadId ?? ""} />
      <input type="hidden" name="opportunityId" value={opportunityId ?? ""} />
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <Field id="i-type" label="Tipo" error={fe.type}>
        <NativeSelect id="i-type" name="type" defaultValue="whatsapp">
          {Object.entries(INTERACTION_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field id="i-when" label="Quando" error={fe.occurredAt} hint="Deixe em branco para agora">
        <Input id="i-when" name="occurredAt" type="datetime-local" />
      </Field>
      <div className="sm:col-span-2">
        <Field id="i-summary" label="O que aconteceu" error={fe.summary}>
          <Textarea id="i-summary" name="summary" rows={2} placeholder="Ex.: Enviei a proposta pelo WhatsApp; cliente pediu retorno na sexta." aria-invalid={!!fe.summary} />
        </Field>
      </div>
      <div className="sm:col-span-2"><SubmitButton variant="secondary" size="sm">Registrar no histórico</SubmitButton></div>
    </form>
  );
}
