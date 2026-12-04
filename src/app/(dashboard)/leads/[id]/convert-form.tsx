"use client";
import { useActionState, useState } from "react";
import { convertLead } from "@/modules/commercial/leads";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import type { FormState } from "@/lib/validation/form-state";

export function ConvertLeadForm({ leadId, defaultTitle, canCreateOpportunity }: { leadId: string; defaultTitle: string; canCreateOpportunity: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(convertLead, {});
  const [withOpp, setWithOpp] = useState(canCreateOpportunity);
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate className="grid gap-4">
      <input type="hidden" name="id" value={leadId} />
      <FormFeedback state={state} />
      <p className="text-sm text-muted-foreground">Cria a empresa (ou reaproveita a do mesmo CNPJ) e o contato com os dados do lead. O lead fica marcado como convertido.</p>
      {canCreateOpportunity && (
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="createOpportunity" checked={withOpp} onChange={(e) => setWithOpp(e.target.checked)} className="size-4 accent-[var(--color-primary)]" />
          Abrir uma negociação no funil
        </label>
      )}
      {withOpp && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-3"><Field id="opportunityTitle" label="Título da negociação" error={fe.opportunityTitle}><Input id="opportunityTitle" name="opportunityTitle" defaultValue={defaultTitle} /></Field></div>
          <Field id="recurring" label="Fee mensal estimado (R$)" error={fe.recurring}><Input id="recurring" name="recurring" inputMode="decimal" placeholder="0,00" aria-invalid={!!fe.recurring} /></Field>
          <Field id="amount" label="Projeto / valor único (R$)" error={fe.amount}><Input id="amount" name="amount" inputMode="decimal" placeholder="0,00" aria-invalid={!!fe.amount} /></Field>
        </div>
      )}
      <div><SubmitButton>Converter em cliente potencial</SubmitButton></div>
    </form>
  );
}
