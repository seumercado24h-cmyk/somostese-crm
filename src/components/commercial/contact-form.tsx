"use client";
import { useActionState, useEffect, useRef } from "react";
import { saveContact } from "@/modules/commercial/companies";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { formatCpf, formatPhone } from "@/lib/validation/br";
import type { FormState } from "@/lib/validation/form-state";

export type ContactValues = {
  id: string; company_id: string | null; full_name: string; job_title: string | null; phone: string | null; whatsapp: string | null;
  email: string | null; cpf: string | null; is_primary: boolean; is_authorized: boolean; notes: string | null;
};

/** Formulário de contato: novo (com empresa fixa ou selecionável) ou edição. */
export function ContactForm({ contact, companyId, companies, onDone }: { contact?: ContactValues; companyId?: string; companies?: { id: string; name: string }[]; onDone?: () => void }) {
  const [state, action] = useActionState<FormState, FormData>(saveContact, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) {
      if (!contact) ref.current?.reset();
      onDone?.();
    }
  }, [state, contact, onDone]);
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, db: string | null | undefined) => (v ? v[k] ?? "" : db ?? "");
  const p = contact?.id ?? "new";

  return (
    <form ref={ref} action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      {contact && <input type="hidden" name="id" value={contact.id} />}
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      {companies ? (
        <div className="sm:col-span-2">
          <Field id={`${p}-companyId`} label="Empresa" error={fe.companyId}>
            <NativeSelect id={`${p}-companyId`} name="companyId" defaultValue={val("companyId", contact?.company_id ?? companyId)}>
              <option value="">Sem empresa (pessoa física)</option>
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </Field>
        </div>
      ) : (
        <input type="hidden" name="companyId" value={contact?.company_id ?? companyId ?? ""} />
      )}
      <Field id={`${p}-fullName`} label="Nome *" error={fe.fullName}><Input id={`${p}-fullName`} name="fullName" defaultValue={val("fullName", contact?.full_name)} aria-invalid={!!fe.fullName} /></Field>
      <Field id={`${p}-jobTitle`} label="Cargo" error={fe.jobTitle}><Input id={`${p}-jobTitle`} name="jobTitle" placeholder="Ex.: Sócio, Gerente de marketing" defaultValue={val("jobTitle", contact?.job_title)} /></Field>
      <Field id={`${p}-whatsapp`} label="WhatsApp" error={fe.whatsapp}><Input id={`${p}-whatsapp`} name="whatsapp" inputMode="tel" placeholder="(85) 99999-9999" defaultValue={val("whatsapp", formatPhone(contact?.whatsapp))} aria-invalid={!!fe.whatsapp} /></Field>
      <Field id={`${p}-phone`} label="Telefone" error={fe.phone}><Input id={`${p}-phone`} name="phone" inputMode="tel" defaultValue={val("phone", formatPhone(contact?.phone))} aria-invalid={!!fe.phone} /></Field>
      <Field id={`${p}-email`} label="E-mail" error={fe.email}><Input id={`${p}-email`} name="email" type="email" defaultValue={val("email", contact?.email)} aria-invalid={!!fe.email} /></Field>
      <Field id={`${p}-cpf`} label="CPF" error={fe.cpf} hint="Opcional"><Input id={`${p}-cpf`} name="cpf" inputMode="numeric" defaultValue={val("cpf", formatCpf(contact?.cpf))} aria-invalid={!!fe.cpf} /></Field>
      <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:gap-6">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isPrimary" defaultChecked={v ? v.isPrimary === "on" : contact?.is_primary} className="size-4 accent-[var(--color-primary)]" />Contato principal da empresa</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isAuthorized" defaultChecked={v ? v.isAuthorized === "on" : contact?.is_authorized} className="size-4 accent-[var(--color-primary)]" />Autorizado a aprovar entregas e solicitar serviços</label>
      </div>
      <div className="sm:col-span-2"><Field id={`${p}-notes`} label="Observações" error={fe.notes}><Textarea id={`${p}-notes`} name="notes" rows={2} defaultValue={val("notes", contact?.notes)} /></Field></div>
      <div className="sm:col-span-2"><SubmitButton>{contact ? "Salvar contato" : "Adicionar contato"}</SubmitButton></div>
    </form>
  );
}
