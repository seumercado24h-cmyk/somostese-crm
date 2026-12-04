"use client";
import { useActionState, useState } from "react";
import { registerSale } from "@/modules/commercial/sales";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { formatCurrency } from "@/lib/formatting";
import type { FormState } from "@/lib/validation/form-state";

type Opp = { id: string; title: string; company_id: string | null; amount: number; recurring_amount: number };
type Prop = { id: string; number: number; title: string; company_id: string | null; opportunity_id: string | null; one_time_amount: number; monthly_amount: number; contract_months: number | null };
const money = (n: number | null | undefined) => (n ? n.toFixed(2).replace(".", ",") : "");
const parse = (s: string) => Number((s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s).replace(/[^\d.]/g, "")) || 0;

export function SaleForm({ companies, opportunities, proposals, members, currentUserId, today, preset }: {
  companies: { id: string; name: string }[]; opportunities: Opp[]; proposals: Prop[]; members: { id: string; name: string }[];
  currentUserId: string; today: string; preset: { company?: string; opportunity?: string; proposal?: string };
}) {
  const [state, action] = useActionState<FormState, FormData>(registerSale, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const p0 = proposals.find((p) => p.id === preset.proposal);
  const o0 = opportunities.find((o) => o.id === (preset.opportunity ?? p0?.opportunity_id));
  const [company, setCompany] = useState(v?.companyId ?? preset.company ?? p0?.company_id ?? o0?.company_id ?? "");
  const [opp, setOpp] = useState(v?.opportunityId ?? o0?.id ?? "");
  const [prop, setProp] = useState(v?.proposalId ?? p0?.id ?? "");
  const [oneTime, setOneTime] = useState(v?.oneTime ?? money(p0 ? p0.one_time_amount : o0?.amount));
  const [recurring, setRecurring] = useState(v?.recurring ?? money(p0 ? p0.monthly_amount : o0?.recurring_amount));
  const [months, setMonths] = useState(v?.contractMonths ?? (p0?.contract_months ? String(p0.contract_months) : ""));
  const [desc, setDesc] = useState(v?.description ?? (p0?.title ?? o0?.title ?? ""));
  const opps = opportunities.filter((o) => o.company_id === company);
  const props = proposals.filter((p) => p.company_id === company);

  function pickOpp(id: string) {
    setOpp(id);
    const o = opportunities.find((x) => x.id === id);
    if (o && !prop) { setOneTime(money(o.amount)); setRecurring(money(o.recurring_amount)); if (!desc) setDesc(o.title); }
  }
  function pickProp(id: string) {
    setProp(id);
    const p = proposals.find((x) => x.id === id);
    if (!p) return;
    setOneTime(money(p.one_time_amount)); setRecurring(money(p.monthly_amount)); setMonths(p.contract_months ? String(p.contract_months) : ""); setDesc(p.title);
    if (p.opportunity_id && opps.some((o) => o.id === p.opportunity_id)) setOpp(p.opportunity_id);
  }
  const r = parse(recurring);
  const total = parse(oneTime) + r * (Number(months) || 1);

  return (
    <form action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <Field id="companyId" label="Empresa *" error={fe.companyId}>
        <NativeSelect id="companyId" name="companyId" value={company} onChange={(e) => { setCompany(e.target.value); setOpp(""); setProp(""); }} aria-invalid={!!fe.companyId}>
          <option value="">Selecione…</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="sellerId" label="Vendedor" error={fe.sellerId}>
        <NativeSelect id="sellerId" name="sellerId" defaultValue={v?.sellerId ?? currentUserId}>
          {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="proposalId" label="Proposta aceita" error={fe.proposalId} hint={company && !props.length ? "Nenhuma proposta em aberto desta empresa." : "Preenche os valores automaticamente."}>
        <NativeSelect id="proposalId" name="proposalId" value={prop} onChange={(e) => pickProp(e.target.value)} disabled={!props.length}>
          <option value="">Sem proposta</option>
          {props.map((p) => <option key={p.id} value={p.id}>#{p.number} · {p.title}</option>)}
        </NativeSelect>
      </Field>
      <Field id="opportunityId" label="Negociação" error={fe.opportunityId} hint="Será marcada como ganha.">
        <NativeSelect id="opportunityId" name="opportunityId" value={opp} onChange={(e) => pickOpp(e.target.value)} disabled={!opps.length}>
          <option value="">Sem negociação</option>
          {opps.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
        </NativeSelect>
      </Field>
      <Field id="recurring" label="Fee mensal (R$)" error={fe.recurring} hint="Gera contrato ativo e entra no MRR">
        <Input id="recurring" name="recurring" inputMode="decimal" placeholder="0,00" value={recurring} onChange={(e) => setRecurring(e.target.value)} aria-invalid={!!fe.recurring} />
      </Field>
      <Field id="oneTime" label="Projeto / valor único (R$)" error={fe.oneTime}>
        <Input id="oneTime" name="oneTime" inputMode="decimal" placeholder="0,00" value={oneTime} onChange={(e) => setOneTime(e.target.value)} aria-invalid={!!fe.oneTime} />
      </Field>
      <Field id="soldAt" label="Data da venda *" error={fe.soldAt}>
        <Input id="soldAt" name="soldAt" type="date" max={today} defaultValue={v?.soldAt ?? today} aria-invalid={!!fe.soldAt} />
      </Field>
      <Field id="contractMonths" label="Prazo do contrato (meses)" error={fe.contractMonths} hint="Vazio = prazo indeterminado">
        <Input id="contractMonths" name="contractMonths" type="number" min={1} max={60} value={months} onChange={(e) => setMonths(e.target.value)} disabled={r <= 0} aria-invalid={!!fe.contractMonths} />
      </Field>
      <div className="sm:col-span-2">
        <Field id="description" label={r > 0 ? "Serviço contratado *" : "Serviço contratado"} error={fe.description} hint="Vira o nome do contrato e da cobrança mensal">
          <Input id="description" name="description" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ex.: Performance + Direção" aria-invalid={!!fe.description} />
        </Field>
      </div>
      <div className="sm:col-span-2"><Field id="notes" label="Observações" error={fe.notes}><Textarea id="notes" name="notes" rows={2} defaultValue={v?.notes ?? ""} /></Field></div>
      <div className="sm:col-span-2 rounded-[var(--radius-control)] bg-muted/60 p-3 text-sm">
        {r > 0 || parse(oneTime) > 0 ? <>Valor total {months ? `em ${months} meses` : "(1º mês + projeto)"}: <strong>{formatCurrency(total)}</strong>. A empresa passa a <strong>Cliente</strong>{r > 0 ? <> e o fee de <strong>{formatCurrency(r)}/mês</strong> entra no MRR</> : ""}.</> : "Informe o fee mensal, o valor do projeto ou os dois."}
      </div>
      <div className="sm:col-span-2"><SubmitButton>Registrar venda</SubmitButton></div>
    </form>
  );
}
