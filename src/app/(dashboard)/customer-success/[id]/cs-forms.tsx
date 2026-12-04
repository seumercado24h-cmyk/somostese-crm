"use client";
import { useActionState, useState } from "react";
import { advanceJourney, saveSuccessAction, setSuccessActionStatus } from "@/modules/cs/actions";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { useFormRound } from "@/components/forms/use-form-round";
import { DISSATISFACTION_REASONS, SUCCESS_STATUS, SUCCESS_TYPES } from "@/lib/validation/cs";
import type { FormState } from "@/lib/validation/form-state";

export function AdvanceForm({ companyId, stageLabel, nextLabel }: { companyId: string; stageLabel: string; nextLabel: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(advanceJourney, {});
  const round = useFormRound(state);
  return (
    <form key={round} action={action} noValidate className="grid gap-2">
      <input type="hidden" name="companyId" value={companyId} />
      <FormFeedback state={state} />
      <Field id="journey-notes" label={`Como foi a etapa "${stageLabel}"?`} hint="Opcional. Fica registrado no histórico da jornada.">
        <Textarea id="journey-notes" name="notes" rows={2} maxLength={2000} />
      </Field>
      <div><SubmitButton size="sm">{nextLabel ? `Concluir etapa e iniciar "${nextLabel}"` : "Concluir jornada"}</SubmitButton></div>
    </form>
  );
}

export function SuccessActionForm({ companyId, members, defaultType }: { companyId: string; members: { id: string; name: string }[]; defaultType?: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveSuccessAction, {});
  const v = state.ok ? undefined : state.values;
  const [type, setType] = useState(v?.type ?? defaultType ?? "plano_acao");
  const round = useFormRound(state, (s) => setType(s.ok ? (defaultType ?? "plano_acao") : (s.values?.type ?? type)));
  const fe = state.fieldErrors ?? {};
  const rated = type === "feedback" || type === "satisfacao";
  return (
    <form key={round} action={action} noValidate className="grid gap-3">
      <input type="hidden" name="companyId" value={companyId} />
      <FormFeedback state={state} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="sa-type" label="Tipo" error={fe.type}>
          <NativeSelect id="sa-type" name="type" value={type} onChange={(e) => setType(e.target.value)}>
            {Object.entries(SUCCESS_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </NativeSelect>
        </Field>
        <Field id="sa-title" label="Resumo *" error={fe.title}>
          <Input id="sa-title" name="title" defaultValue={v?.title ?? ""} maxLength={200}
            placeholder={rated ? "Ex.: Reunião mensal de resultados" : type === "expansao" ? "Ex.: Incluir audiovisual no fee" : type === "risco" ? "Ex.: Cliente reclamou do volume de leads" : "Ex.: Revisar estratégia de campanhas"} />
        </Field>
      </div>
      {rated && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="sa-satisfaction" label="Nota do cliente (1 a 5)" error={fe.satisfaction}>
            <NativeSelect id="sa-satisfaction" name="satisfaction" defaultValue={v?.satisfaction ?? ""}>
              <option value="">Selecione</option>
              {["5 · Muito satisfeito", "4 · Satisfeito", "3 · Neutro", "2 · Insatisfeito", "1 · Muito insatisfeito"].map((l) => <option key={l} value={l[0]}>{l}</option>)}
            </NativeSelect>
          </Field>
          <Field id="sa-reason" label="Motivo da insatisfação" error={fe.reason} hint="Obrigatório para notas 3 ou menos no feedback">
            <NativeSelect id="sa-reason" name="reason" defaultValue={v?.reason ?? ""}>
              <option value="">Nenhum</option>
              {DISSATISFACTION_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </NativeSelect>
          </Field>
        </div>
      )}
      <Field id="sa-description" label={rated ? "O que o cliente disse" : "Detalhes / plano"} error={fe.description}>
        <Textarea id="sa-description" name="description" rows={3} defaultValue={v?.description ?? ""} maxLength={4000} />
      </Field>
      {!rated && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="sa-owner" label="Responsável" error={fe.ownerId}>
            <NativeSelect id="sa-owner" name="ownerId" defaultValue={v?.ownerId ?? ""}>
              <option value="">Eu mesmo</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </NativeSelect>
          </Field>
          <Field id="sa-due" label="Prazo" error={fe.dueDate}><Input id="sa-due" name="dueDate" type="date" defaultValue={v?.dueDate ?? ""} /></Field>
        </div>
      )}
      <div><SubmitButton>{rated ? "Registrar feedback" : "Registrar ação"}</SubmitButton></div>
    </form>
  );
}

export function ActionStatusForm({ id, status }: { id: string; status: string }) {
  const [state, action] = useActionState<FormState, FormData>(setSuccessActionStatus, {});
  const round = useFormRound(state);
  return (
    <form key={round} action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`st-${id}`} className="sr-only">Status</label>
      <NativeSelect id={`st-${id}`} name="status" defaultValue={state.ok ? undefined : status} className="h-9 w-auto text-sm">
        {Object.entries(SUCCESS_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </NativeSelect>
      <SubmitButton size="sm" variant="outline">Atualizar</SubmitButton>
      {state.error && <span className="text-xs text-destructive">{state.error}</span>}
    </form>
  );
}
