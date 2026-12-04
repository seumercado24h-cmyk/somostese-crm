"use client";
import { useActionState, useState } from "react";
import { registerApproval } from "@/modules/operations/deliverables";
import { Field } from "@/components/ui/field";
import { NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { APPROVAL_STATUS } from "@/lib/validation/operations";
import type { FormState } from "@/lib/validation/form-state";

export function ApprovalForm({ deliverableId, contacts }: { deliverableId: string; contacts: { id: string; name: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(registerApproval, {});
  const [round, setRound] = useState(0);
  const [seen, setSeen] = useState(state);
  if (state !== seen) { setSeen(state); setRound((r) => r + 1); }
  const fe = state.fieldErrors ?? {};
  const v = state.ok ? undefined : state.values;
  return (
    <form key={round} action={action} noValidate className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="deliverableId" value={deliverableId} />
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <Field id="ap-status" label="Retorno do cliente *" error={fe.status}>
        <NativeSelect id="ap-status" name="status" defaultValue={v?.status ?? "aprovado"}>
          {Object.entries(APPROVAL_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field id="ap-contact" label="Quem respondeu" error={fe.contactId}>
        <NativeSelect id="ap-contact" name="contactId" defaultValue={v?.contactId ?? ""}>
          <option value="">Não informado</option>
          {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <div className="sm:col-span-2"><Field id="ap-comments" label="Comentários" error={fe.comments} hint="Obrigatório quando o cliente pede ajustes"><Textarea id="ap-comments" name="comments" rows={2} defaultValue={v?.comments ?? ""} aria-invalid={!!fe.comments} /></Field></div>
      <div><SubmitButton variant="outline">Registrar retorno</SubmitButton></div>
    </form>
  );
}
