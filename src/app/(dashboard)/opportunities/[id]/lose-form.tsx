"use client";
import { useActionState, useState } from "react";
import { XCircle } from "lucide-react";
import { loseOpportunity } from "@/modules/commercial/opportunities";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import type { FormState } from "@/lib/validation/form-state";

export function LoseForm({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<FormState, FormData>(loseOpportunity, {});
  if (!open) return <Button variant="outline" size="sm" onClick={() => setOpen(true)}><XCircle aria-hidden />Marcar como perdida</Button>;
  return (
    <form action={action} noValidate className="grid w-full gap-3 rounded-[var(--radius-control)] border border-border p-4">
      <input type="hidden" name="id" value={id} />
      <FormFeedback state={state} />
      <Field id="lostReason" label="Por que a negociação foi perdida? *" error={state.fieldErrors?.lostReason} hint="Preço, prazo, escolheu concorrente, sem resposta… Isso alimenta os relatórios.">
        <Textarea id="lostReason" name="lostReason" rows={2} autoFocus />
      </Field>
      <div className="flex gap-2">
        <SubmitButton variant="destructive">Confirmar perda</SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
      </div>
    </form>
  );
}
