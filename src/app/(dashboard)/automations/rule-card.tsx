"use client";
import { useActionState, useState } from "react";
import { saveRule, runNow } from "@/modules/automations/actions";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { RULE_PARAMS, TRIGGER_LABEL } from "@/lib/validation/automations";
import type { FormState } from "@/lib/validation/form-state";

export type RuleView = {
  id: string; key: string; name: string; description: string | null; trigger: string; active: boolean;
  conditions: Record<string, unknown>; ok30: number; fail30: number; lastRun: string | null;
};

export function RuleCard({ rule, members, canEdit }: { rule: RuleView; members: { id: string; name: string }[]; canEdit: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(saveRule, {});
  const [active, setActive] = useState(rule.active);
  const p = RULE_PARAMS[rule.key];
  const fe = state.fieldErrors ?? {};
  const chosen = new Set((rule.conditions.membros as string[] | undefined) ?? []);
  return (
    <form action={action} noValidate aria-label={rule.name} className="grid content-start gap-3 rounded-[var(--radius-card)] border border-border bg-card p-4">
      <input type="hidden" name="id" value={rule.id} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{rule.name}</p>
          <p className="text-sm text-muted-foreground">{rule.description}</p>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="isActive" checked={active} onChange={(e) => setActive(e.target.checked)} disabled={!canEdit} className="size-4 accent-[var(--primary)]" />
          {active ? "Ligada" : "Desligada"}
        </label>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        <Badge variant="outline">{TRIGGER_LABEL[rule.trigger] ?? rule.trigger}</Badge>
        <Badge variant="neutral">{rule.ok30} execução(ões) em 30 dias</Badge>
        {rule.fail30 > 0 && <Badge variant="destructive">{rule.fail30} falha(s)</Badge>}
      </div>
      {p && "min" in p && (
        <Field id={`p-${rule.id}`} label={p.label} error={fe[p.field]}>
          <div className="flex items-center gap-2">
            <Input id={`p-${rule.id}`} name={p.field} type="number" inputMode="numeric" min={p.min} max={p.max} defaultValue={String(rule.conditions[p.field] ?? "")} disabled={!canEdit} className="w-28" />
            <span className="text-sm text-muted-foreground">{p.unit}</span>
          </div>
        </Field>
      )}
      {p && p.field === "membros" && (
        <fieldset className="grid gap-1.5">
          <legend className="mb-1 text-sm font-medium">{p.label}</legend>
          <p className="text-xs text-muted-foreground">Nenhum marcado = todos que podem editar leads.</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {members.map((m) => (
              <label key={m.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="membros" value={m.id} defaultChecked={chosen.has(m.id)} disabled={!canEdit} className="size-4" />{m.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <FormFeedback state={state} />
      {canEdit && <div><SubmitButton size="sm" variant="outline">Salvar</SubmitButton></div>}
    </form>
  );
}

export function RunNowButton() {
  const [state, action] = useActionState<FormState, FormData>(runNow, {});
  return (
    <form action={action} className="grid justify-items-end gap-2">
      <SubmitButton>Executar agora</SubmitButton>
      {(state.message || state.error) && <p role="status" className={state.error ? "text-sm text-destructive" : "text-sm text-success"}>{state.error ?? state.message}</p>}
    </form>
  );
}
