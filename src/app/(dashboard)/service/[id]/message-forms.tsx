"use client";
import { useActionState } from "react";
import { addMessage, closeConversation } from "@/modules/operations/service";
import { Field } from "@/components/ui/field";
import { NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { useFormRound } from "@/components/forms/use-form-round";
import { DIRECTIONS } from "@/lib/validation/operations";
import type { FormState } from "@/lib/validation/form-state";

export function MessageForm({ conversationId }: { conversationId: string }) {
  const [state, action] = useActionState<FormState, FormData>(addMessage, {});
  const round = useFormRound(state);
  const v = state.ok ? undefined : state.values;
  return (
    <form key={round} action={action} noValidate className="grid gap-3 sm:grid-cols-[12rem_1fr]">
      <input type="hidden" name="conversationId" value={conversationId} />
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <Field id="direction" label="Tipo" error={state.fieldErrors?.direction}>
        <NativeSelect id="direction" name="direction" defaultValue={v?.direction ?? "saida"}>
          {Object.entries(DIRECTIONS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field id="body" label="Mensagem" error={state.fieldErrors?.body}><Textarea id="body" name="body" rows={2} defaultValue={v?.body ?? ""} /></Field>
      <div className="sm:col-start-2"><SubmitButton size="sm">Registrar</SubmitButton></div>
    </form>
  );
}

export function CloseForm({ id }: { id: string }) {
  const [state, action] = useActionState<FormState, FormData>(closeConversation, {});
  return (
    <form action={action} noValidate className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="id" value={id} />
      <Field id="satisfaction" label="Satisfação do cliente" hint="Se o cliente avaliou (1 a 5)">
        <NativeSelect id="satisfaction" name="satisfaction" defaultValue="" className="w-48">
          <option value="">Não avaliou</option>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({n})</option>)}
        </NativeSelect>
      </Field>
      <SubmitButton variant="outline">Encerrar atendimento</SubmitButton>
      {state.error && <p role="alert" className="w-full text-sm text-destructive">{state.error}</p>}
    </form>
  );
}
