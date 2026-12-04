"use client";
import { useActionState } from "react";
import { saveContract } from "@/modules/commercial/sales";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { CONTRACT_STATUS } from "@/lib/validation/commercial";
import type { FormState } from "@/lib/validation/form-state";

export type ContractValues = {
  id: string; company_id: string; title: string; number: string | null; status: string; start_date: string | null; end_date: string | null;
  renewal_date: string | null; monthly_value: number; total_value: number;
};
const money = (n: number | undefined) => (n ? n.toFixed(2).replace(".", ",") : "");

export function ContractForm({ contract, companies, presetCompany }: { contract?: ContractValues; companies: { id: string; name: string }[]; presetCompany?: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveContract, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, db: string | null | undefined) => (v ? v[k] ?? "" : db ?? "");
  return (
    <form action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      {contract && <input type="hidden" name="id" value={contract.id} />}
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <div className="sm:col-span-2"><Field id="title" label="Objeto do contrato *" error={fe.title}><Input id="title" name="title" defaultValue={val("title", contract?.title)} aria-invalid={!!fe.title} /></Field></div>
      <Field id="companyId" label="Empresa *" error={fe.companyId}>
        <NativeSelect id="companyId" name="companyId" defaultValue={val("companyId", contract?.company_id ?? presetCompany)} aria-invalid={!!fe.companyId}>
          <option value="">Selecione…</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="number" label="Número" error={fe.number} hint="Opcional. Ex.: TESE-2026-014"><Input id="number" name="number" defaultValue={val("number", contract?.number)} aria-invalid={!!fe.number} /></Field>
      <Field id="status" label="Status *" error={fe.status}>
        <NativeSelect id="status" name="status" defaultValue={val("status", contract?.status ?? "ativo")}>
          {Object.entries(CONTRACT_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field id="monthlyValue" label="Valor mensal (R$)" error={fe.monthlyValue}><Input id="monthlyValue" name="monthlyValue" inputMode="decimal" placeholder="0,00" defaultValue={val("monthlyValue", money(contract?.monthly_value))} aria-invalid={!!fe.monthlyValue} /></Field>
      <Field id="startDate" label="Início" error={fe.startDate}><Input id="startDate" name="startDate" type="date" defaultValue={val("startDate", contract?.start_date)} /></Field>
      <Field id="endDate" label="Fim" error={fe.endDate}><Input id="endDate" name="endDate" type="date" defaultValue={val("endDate", contract?.end_date)} aria-invalid={!!fe.endDate} /></Field>
      <Field id="renewalDate" label="Renovação" error={fe.renewalDate} hint="Data para conversar sobre renovação"><Input id="renewalDate" name="renewalDate" type="date" defaultValue={val("renewalDate", contract?.renewal_date)} /></Field>
      <Field id="totalValue" label="Valor total (R$)" error={fe.totalValue}><Input id="totalValue" name="totalValue" inputMode="decimal" placeholder="0,00" defaultValue={val("totalValue", money(contract?.total_value))} /></Field>
      <div className="sm:col-span-2"><SubmitButton>{contract ? "Salvar contrato" : "Criar contrato"}</SubmitButton></div>
    </form>
  );
}
