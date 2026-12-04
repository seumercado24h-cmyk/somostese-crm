"use client";
import { useActionState } from "react";
import { saveLead } from "@/modules/commercial/leads";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { LEAD_SOURCES, LEAD_STATUS, LEAD_TEMPERATURE, PRIORITIES } from "@/lib/validation/commercial";
import { formatCnpj, formatPhone } from "@/lib/validation/br";
import type { FormState } from "@/lib/validation/form-state";

type Opt = { id: string; name: string };
export type LeadValues = {
  id: string; name: string; company_name: string | null; cnpj: string | null; phone: string | null; whatsapp: string | null; email: string | null;
  source: string | null; service_interest_id: string | null; owner_id: string | null; temperature: string; priority: string; status: string; notes: string | null;
};

export function LeadForm({ lead, members, services, currentUserId, autoDistribute = false }: { lead?: LeadValues; members: Opt[]; services: Opt[]; currentUserId: string; autoDistribute?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(saveLead, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, db: string | null | undefined) => (v ? v[k] ?? "" : db ?? "");
  return (
    <form action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      {lead && <input type="hidden" name="id" value={lead.id} />}
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <Field id="name" label="Nome do contato *" error={fe.name}><Input id="name" name="name" defaultValue={val("name", lead?.name)} aria-invalid={!!fe.name} autoFocus={!lead} /></Field>
      <Field id="companyName" label="Empresa" error={fe.companyName}><Input id="companyName" name="companyName" defaultValue={val("companyName", lead?.company_name)} /></Field>
      <Field id="whatsapp" label="WhatsApp" error={fe.whatsapp}><Input id="whatsapp" name="whatsapp" inputMode="tel" placeholder="(85) 99999-9999" defaultValue={val("whatsapp", formatPhone(lead?.whatsapp))} aria-invalid={!!fe.whatsapp} /></Field>
      <Field id="phone" label="Telefone" error={fe.phone}><Input id="phone" name="phone" inputMode="tel" defaultValue={val("phone", formatPhone(lead?.phone))} aria-invalid={!!fe.phone} /></Field>
      <Field id="email" label="E-mail" error={fe.email}><Input id="email" name="email" type="email" defaultValue={val("email", lead?.email)} aria-invalid={!!fe.email} /></Field>
      <Field id="cnpj" label="CNPJ" error={fe.cnpj} hint="Se informado, a conversão reaproveita a empresa já cadastrada."><Input id="cnpj" name="cnpj" inputMode="numeric" defaultValue={val("cnpj", formatCnpj(lead?.cnpj))} aria-invalid={!!fe.cnpj} /></Field>
      <Field id="source" label="Origem" error={fe.source}>
        <NativeSelect id="source" name="source" defaultValue={val("source", lead?.source)}>
          <option value="">Não informada</option>
          {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
          {lead?.source && !(LEAD_SOURCES as readonly string[]).includes(lead.source) && <option value={lead.source}>{lead.source}</option>}
        </NativeSelect>
      </Field>
      <Field id="serviceInterestId" label="Serviço de interesse" error={fe.serviceInterestId}>
        <NativeSelect id="serviceInterestId" name="serviceInterestId" defaultValue={val("serviceInterestId", lead?.service_interest_id)}>
          <option value="">Ainda não definido</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="ownerId" label="Responsável" error={fe.ownerId}>
        <NativeSelect id="ownerId" name="ownerId" defaultValue={val("ownerId", lead?.owner_id ?? (autoDistribute ? "auto" : currentUserId))}>
          {autoDistribute && !lead && <option value="auto">Distribuir automaticamente (rodízio)</option>}
          {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </NativeSelect>
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id="temperature" label="Temperatura" error={fe.temperature}>
          <NativeSelect id="temperature" name="temperature" defaultValue={val("temperature", lead?.temperature ?? "morno")}>
            {Object.entries(LEAD_TEMPERATURE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </NativeSelect>
        </Field>
        <Field id="priority" label="Prioridade" error={fe.priority}>
          <NativeSelect id="priority" name="priority" defaultValue={val("priority", lead?.priority ?? "media")}>
            {Object.entries(PRIORITIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </NativeSelect>
        </Field>
      </div>
      {lead && (
        <Field id="status" label="Status" error={fe.status}>
          <NativeSelect id="status" name="status" defaultValue={val("status", lead.status)}>
            {Object.entries(LEAD_STATUS).filter(([k]) => k !== "convertido").map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </NativeSelect>
        </Field>
      )}
      <div className="sm:col-span-2"><Field id="notes" label="Observações" error={fe.notes}><Textarea id="notes" name="notes" rows={3} defaultValue={val("notes", lead?.notes)} placeholder="O que a pessoa precisa, orçamento, prazo, como chegou até a TESE…" /></Field></div>
      <div className="sm:col-span-2"><SubmitButton>{lead ? "Salvar lead" : "Cadastrar lead"}</SubmitButton></div>
    </form>
  );
}
