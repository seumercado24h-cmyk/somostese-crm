"use client";
import { useActionState, useEffect, useRef } from "react";
import { addStage, updateStage } from "@/modules/settings/pipeline";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import type { FormState } from "@/lib/validation/form-state";
import { toast } from "sonner";

function Errors({ state }: { state: FormState }) {
  const msgs = [state.error, ...Object.values(state.fieldErrors ?? {})].filter(Boolean);
  return msgs.length ? <p role="alert" className="text-xs text-destructive sm:col-span-3">{msgs.join(" · ")}</p> : null;
}

export function StageRowForm({ id, name, probability, fixed, disabled }: { id: string; name: string; probability: number; fixed: boolean; disabled: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(updateStage, {});
  useEffect(() => { if (state.ok) toast.success(state.message); }, [state]);
  return (
    <form action={action} noValidate className="grid flex-1 gap-2 sm:grid-cols-[1fr_96px_auto] sm:items-center">
      <input type="hidden" name="id" value={id} />
      <label className="sr-only" htmlFor={`n-${id}`}>Nome da etapa</label>
      <Input id={`n-${id}`} name="name" defaultValue={name} disabled={disabled} className="h-9" />
      <div className="flex items-center gap-1">
        <label className="sr-only" htmlFor={`p-${id}`}>Probabilidade (%)</label>
        <Input id={`p-${id}`} name="probability" type="number" min={0} max={100} defaultValue={probability} disabled={disabled || fixed} className="h-9" />
        <span className="text-sm text-muted-foreground">%</span>
      </div>
      {!disabled && <SubmitButton size="sm" variant="outline">Salvar</SubmitButton>}
      <Errors state={state} />
    </form>
  );
}

export function AddStageForm() {
  const [state, action] = useActionState<FormState, FormData>(addStage, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) { ref.current?.reset(); toast.success(state.message); } }, [state]);
  return (
    <form ref={ref} action={action} noValidate className="grid gap-2 sm:grid-cols-[1fr_96px_auto] sm:items-end">
      <div><label htmlFor="new-name" className="text-xs font-medium">Nova etapa</label><Input id="new-name" name="name" placeholder="Ex.: Reunião agendada" className="h-9" /></div>
      <div><label htmlFor="new-prob" className="text-xs font-medium">Probabilidade</label><Input id="new-prob" name="probability" type="number" min={0} max={100} defaultValue={30} className="h-9" /></div>
      <SubmitButton size="sm">Adicionar</SubmitButton>
      <Errors state={state} />
    </form>
  );
}
