"use client";
import { useActionState } from "react";
import { addTicketNote } from "@/modules/operations/tickets";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { useFormRound } from "@/components/forms/use-form-round";
import type { FormState } from "@/lib/validation/form-state";

export function NoteForm({ ticketId }: { ticketId: string }) {
  const [state, action] = useActionState<FormState, FormData>(addTicketNote, {});
  const round = useFormRound(state);
  const v = state.ok ? undefined : state.values;
  return (
    <form key={round} action={action} noValidate className="grid gap-2">
      <input type="hidden" name="ticketId" value={ticketId} />
      <FormFeedback state={state} />
      <Field id="note-body" label="Comentário" error={state.fieldErrors?.body}><Textarea id="note-body" name="body" rows={2} defaultValue={v?.body ?? ""} /></Field>
      <div><SubmitButton variant="outline" size="sm">Comentar</SubmitButton></div>
    </form>
  );
}
