"use client";
import { useActionState, useEffect, useRef } from "react";
import { createGoal } from "@/modules/settings/actions";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import type { FormState } from "@/lib/validation/form-state";

export function GoalForm({ members, defaults }: { members: { id: string; full_name: string }[]; defaults: { start: string; end: string } }) {
  const [state, action] = useActionState<FormState, FormData>(createGoal, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <form ref={ref} action={action} noValidate className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div className="sm:col-span-2 lg:col-span-3"><FormFeedback state={state} /></div>
      <Field id="profileId" label="Responsável" error={fe.profileId}>
        <NativeSelect id="profileId" name="profileId" defaultValue={v.profileId ?? ""}>
          <option value="">Meta da equipe (organização)</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="metric" label="Indicador" error={fe.metric}>
        <NativeSelect id="metric" name="metric" defaultValue={v.metric ?? "receita"}>
          <option value="receita">Receita (R$)</option>
          <option value="vendas">Quantidade de vendas</option>
        </NativeSelect>
      </Field>
      <Field id="target" label="Valor da meta" error={fe.target} hint="Ex.: 50.000,00">
        <Input id="target" name="target" inputMode="decimal" required defaultValue={v.target} aria-invalid={!!fe.target} />
      </Field>
      <Field id="periodStart" label="Início" error={fe.periodStart}>
        <Input id="periodStart" name="periodStart" type="date" required defaultValue={v.periodStart ?? defaults.start} aria-invalid={!!fe.periodStart} />
      </Field>
      <Field id="periodEnd" label="Fim" error={fe.periodEnd}>
        <Input id="periodEnd" name="periodEnd" type="date" required defaultValue={v.periodEnd ?? defaults.end} aria-invalid={!!fe.periodEnd} />
      </Field>
      <div className="flex items-end"><SubmitButton className="w-full sm:w-auto">Cadastrar meta</SubmitButton></div>
    </form>
  );
}
