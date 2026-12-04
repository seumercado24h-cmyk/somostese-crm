"use client";
import { useActionState, useState } from "react";
import { saveOpportunity } from "@/modules/commercial/opportunities";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import type { FormState } from "@/lib/validation/form-state";

type Opt = { id: string; name: string };
export type OpportunityValues = {
  id: string; title: string; company_id: string | null; contact_id: string | null; stage_id: string; owner_id: string | null;
  amount: number; recurring_amount: number; expected_close_date: string | null; notes: string | null;
};

const money = (n: number | null | undefined) => (n ? String(n).replace(".", ",") : "");

export function OpportunityForm({ opportunity, companies, contacts, stages, members, currentUserId, presetCompany, presetStage }: {
  opportunity?: OpportunityValues; companies: Opt[]; contacts: { id: string; name: string; company_id: string | null }[];
  stages: Opt[]; members: Opt[]; currentUserId: string; presetCompany?: string; presetStage?: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveOpportunity, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, db: string | null | undefined) => (v ? v[k] ?? "" : db ?? "");
  const [company, setCompany] = useState(val("companyId", opportunity?.company_id ?? presetCompany));
  const companyContacts = contacts.filter((c) => c.company_id === company);

  return (
    <form action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      {opportunity && <input type="hidden" name="id" value={opportunity.id} />}
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <div className="sm:col-span-2">
        <Field id="title" label="Título da negociação *" error={fe.title} hint="Ex.: Performance + Direção — Clínica Vida">
          <Input id="title" name="title" defaultValue={val("title", opportunity?.title)} aria-invalid={!!fe.title} autoFocus={!opportunity} />
        </Field>
      </div>
      <Field id="companyId" label="Empresa *" error={fe.companyId}>
        <NativeSelect id="companyId" name="companyId" value={company} onChange={(e) => setCompany(e.target.value)} aria-invalid={!!fe.companyId}>
          <option value="">Selecione…</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="contactId" label="Contato" error={fe.contactId} hint={company && !companyContacts.length ? "Esta empresa ainda não tem contatos." : undefined}>
        <NativeSelect id="contactId" name="contactId" key={company} defaultValue={company === (opportunity?.company_id ?? presetCompany) ? val("contactId", opportunity?.contact_id) : ""} disabled={!companyContacts.length}>
          <option value="">Nenhum</option>
          {companyContacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="stageId" label="Etapa do funil *" error={fe.stageId}>
        <NativeSelect id="stageId" name="stageId" defaultValue={val("stageId", opportunity?.stage_id ?? presetStage ?? stages[0]?.id)} aria-invalid={!!fe.stageId}>
          {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="ownerId" label="Responsável" error={fe.ownerId}>
        <NativeSelect id="ownerId" name="ownerId" defaultValue={val("ownerId", opportunity?.owner_id ?? currentUserId)}>
          {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="recurringAmount" label="Fee mensal previsto (R$)" error={fe.recurringAmount} hint="Valor recorrente por mês">
        <Input id="recurringAmount" name="recurringAmount" inputMode="decimal" placeholder="0,00" defaultValue={val("recurringAmount", money(opportunity?.recurring_amount))} aria-invalid={!!fe.recurringAmount} />
      </Field>
      <Field id="amount" label="Valor de projeto previsto (R$)" error={fe.amount} hint="Valor único (setup, site, audiovisual…)">
        <Input id="amount" name="amount" inputMode="decimal" placeholder="0,00" defaultValue={val("amount", money(opportunity?.amount))} aria-invalid={!!fe.amount} />
      </Field>
      <Field id="expectedCloseDate" label="Previsão de fechamento" error={fe.expectedCloseDate}>
        <Input id="expectedCloseDate" name="expectedCloseDate" type="date" defaultValue={val("expectedCloseDate", opportunity?.expected_close_date)} />
      </Field>
      <div className="sm:col-span-2"><Field id="notes" label="Observações" error={fe.notes}><Textarea id="notes" name="notes" rows={3} defaultValue={val("notes", opportunity?.notes)} placeholder="Dores, objetivos, decisores, concorrentes…" /></Field></div>
      <div className="sm:col-span-2"><SubmitButton>{opportunity ? "Salvar negociação" : "Criar negociação"}</SubmitButton></div>
    </form>
  );
}
