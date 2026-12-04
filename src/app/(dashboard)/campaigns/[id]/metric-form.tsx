"use client";
import { useActionState } from "react";
import { saveMetric } from "@/modules/operations/campaigns";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { useFormRound } from "@/components/forms/use-form-round";
import type { FormState } from "@/lib/validation/form-state";

const FIELDS = [
  { k: "impressions", l: "Impressões", money: false },
  { k: "clicks", l: "Cliques", money: false },
  { k: "spend", l: "Investido (R$)", money: true },
  { k: "leads", l: "Leads", money: false },
  { k: "conversions", l: "Conversões / vendas", money: false },
  { k: "revenue", l: "Receita gerada (R$)", money: true },
] as const;

export function MetricForm({ campaignId, today }: { campaignId: string; today: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveMetric, {});
  const round = useFormRound(state);
  const fe = state.fieldErrors ?? {};
  const v = state.ok ? undefined : state.values;
  return (
    <form key={round} action={action} noValidate className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7 lg:items-end">
      <input type="hidden" name="campaignId" value={campaignId} />
      <div className="col-span-2 sm:col-span-4 lg:col-span-7"><FormFeedback state={state} /></div>
      <Field id="metricDate" label="Dia *" error={fe.metricDate}><Input id="metricDate" name="metricDate" type="date" max={today} defaultValue={v?.metricDate ?? today} /></Field>
      {FIELDS.map((f) => (
        <Field key={f.k} id={`m-${f.k}`} label={f.l} error={fe[f.k]}>
          <Input id={`m-${f.k}`} name={f.k} inputMode={f.money ? "decimal" : "numeric"} placeholder="0" defaultValue={v?.[f.k] ?? ""} aria-invalid={!!fe[f.k]} />
        </Field>
      ))}
      <div className="col-span-2 sm:col-span-4 lg:col-span-7"><SubmitButton variant="outline">Lançar números do dia</SubmitButton></div>
    </form>
  );
}
