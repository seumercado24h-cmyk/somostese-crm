"use client";
import { useActionState, useState } from "react";
import { Sparkles } from "lucide-react";
import { runAi, type AiState } from "@/modules/ai/actions";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { AiText } from "./ai-text";

type Opt = { id: string; name: string };
const KINDS = {
  cliente: "Resumo do cliente, riscos e oportunidades",
  oportunidade: "Próximos passos de uma negociação",
  atendimento: "Resumo do atendimento e resposta sugerida",
  ticket: "Classificar solicitação e sugerir resposta",
  relatorio: "Relatório executivo do período",
} as const;

export function AiForm({ options, initial, period, disabled }: {
  options: Record<"cliente" | "oportunidade" | "atendimento" | "ticket", Opt[]>;
  initial: { kind: string; id: string }; period: { from: string; to: string }; disabled: boolean;
}) {
  const [state, action] = useActionState<AiState, FormData>(runAi, {});
  const [kind, setKind] = useState<keyof typeof KINDS>((initial.kind in KINDS ? initial.kind : "cliente") as keyof typeof KINDS);
  const v = state.values ?? {};
  // O React limpa o formulário depois de cada envio; remontar o seletor mantém o tipo escolhido na tela.
  const stamp = `${state.error ?? ""}|${state.output?.length ?? ""}|${state.label ?? ""}`;
  const label = { cliente: "Cliente", oportunidade: "Negociação", atendimento: "Atendimento", ticket: "Ticket" } as const;
  return (
    <div className="grid gap-5">
      <form action={action} noValidate className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field id="ai-kind" label="O que você precisa">
          <NativeSelect id="ai-kind" name="kind" key={stamp} defaultValue={kind} onChange={(e) => setKind(e.target.value as keyof typeof KINDS)}>
            {Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </NativeSelect>
        </Field>
        {kind === "relatorio" ? (
          <div className="grid grid-cols-2 gap-2">
            <Field id="ai-from" label="De"><Input id="ai-from" name="from" type="date" defaultValue={v.from ?? period.from} /></Field>
            <Field id="ai-to" label="Até"><Input id="ai-to" name="to" type="date" defaultValue={v.to ?? period.to} /></Field>
          </div>
        ) : (
          <Field id={`ai-target-${kind}`} label={label[kind]}>
            <NativeSelect id={`ai-target-${kind}`} name={`target_${kind}`} key={kind} defaultValue={v[`target_${kind}`] ?? (initial.kind === kind ? initial.id : "")}>
              <option value="">Selecione</option>
              {options[kind].map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </NativeSelect>
          </Field>
        )}
        <SubmitButton disabled={disabled}><Sparkles aria-hidden />Analisar</SubmitButton>
      </form>
      {state.error && <Alert type="error">{state.error}</Alert>}
      {state.ok && state.output && (
        <section aria-label="Resultado da análise" className="rounded-[var(--radius-card)] border border-border bg-card p-5">
          <p className="mb-3 text-xs text-muted-foreground">{KINDS[state.kind as keyof typeof KINDS]} · {state.label}</p>
          <AiText text={state.output} />
          <p className="mt-4 text-xs text-muted-foreground">Gerado por IA a partir dos dados do CRM. Revise antes de usar ou enviar ao cliente.</p>
        </section>
      )}
    </div>
  );
}
