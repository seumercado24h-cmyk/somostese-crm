"use client";
import { useActionState, useState } from "react";
import { saveProposal } from "@/modules/commercial/proposals";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import type { FormState } from "@/lib/validation/form-state";

export type ProposalValues = {
  id: string; title: string; company_id: string | null; opportunity_id: string | null; valid_until: string | null;
  contract_months: number | null; conditions: string | null; notes: string | null;
};

export function ProposalForm({ proposal, companies, opportunities, preset }: {
  proposal?: ProposalValues; companies: { id: string; name: string }[];
  opportunities: { id: string; title: string; company_id: string | null }[]; preset?: { company?: string; opportunity?: string; title?: string; validUntil?: string };
}) {
  const [state, action] = useActionState<FormState, FormData>(saveProposal, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, db: string | number | null | undefined) => (v ? v[k] ?? "" : db == null ? "" : String(db));
  const [company, setCompany] = useState(val("companyId", proposal?.company_id ?? preset?.company));
  const opps = opportunities.filter((o) => o.company_id === company);
  return (
    <form action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      {proposal && <input type="hidden" name="id" value={proposal.id} />}
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <div className="sm:col-span-2">
        <Field id="title" label="Título da proposta *" error={fe.title} hint="Aparece no topo do documento enviado ao cliente">
          <Input id="title" name="title" defaultValue={val("title", proposal?.title ?? preset?.title)} aria-invalid={!!fe.title} autoFocus={!proposal} />
        </Field>
      </div>
      <Field id="companyId" label="Empresa *" error={fe.companyId}>
        <NativeSelect id="companyId" name="companyId" value={company} onChange={(e) => setCompany(e.target.value)} aria-invalid={!!fe.companyId}>
          <option value="">Selecione…</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="opportunityId" label="Negociação" error={fe.opportunityId} hint={company && !opps.length ? "Sem negociação em aberto para esta empresa." : undefined}>
        <NativeSelect id="opportunityId" name="opportunityId" key={company} defaultValue={val("opportunityId", proposal?.opportunity_id ?? preset?.opportunity)} disabled={!opps.length}>
          <option value="">Nenhuma</option>
          {opps.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
        </NativeSelect>
      </Field>
      <Field id="validUntil" label="Válida até" error={fe.validUntil}>
        <Input id="validUntil" name="validUntil" type="date" defaultValue={val("validUntil", proposal?.valid_until ?? preset?.validUntil)} />
      </Field>
      <Field id="contractMonths" label="Prazo do contrato (meses)" error={fe.contractMonths} hint="Para o fee mensal. Deixe vazio se for só projeto.">
        <Input id="contractMonths" name="contractMonths" type="number" min={1} max={60} inputMode="numeric" defaultValue={val("contractMonths", proposal?.contract_months)} aria-invalid={!!fe.contractMonths} />
      </Field>
      <div className="sm:col-span-2"><Field id="conditions" label="Condições comerciais" error={fe.conditions}><Textarea id="conditions" name="conditions" rows={3} defaultValue={val("conditions", proposal?.conditions)} placeholder="Forma de pagamento, vencimento, o que está incluso, reajuste…" /></Field></div>
      <div className="sm:col-span-2"><Field id="notes" label="Observações internas" error={fe.notes} hint="Não aparece no documento do cliente"><Textarea id="notes" name="notes" rows={2} defaultValue={val("notes", proposal?.notes)} /></Field></div>
      <div className="sm:col-span-2"><SubmitButton>{proposal ? "Salvar dados" : "Criar e adicionar itens"}</SubmitButton></div>
    </form>
  );
}
