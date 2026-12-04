"use client";
import { useActionState, useState } from "react";
import { saveTicket } from "@/modules/operations/tickets";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { useFormRound } from "@/components/forms/use-form-round";
import { TICKET_CATEGORIES, TICKET_PRIORITY, TICKET_SLA_LABEL, TICKET_STATUS } from "@/lib/validation/operations";
import type { FormState } from "@/lib/validation/form-state";

type Opt = { id: string; name: string };
export type TicketValues = { id: string; subject: string; category: string; priority: string; status: string; company_id: string | null; contact_id: string | null; assignee_id: string | null; due_local: string; description: string | null; solution: string | null };

export function TicketForm({ ticket, companies, contacts, members, canAssign, preset }: {
  ticket?: TicketValues; companies: Opt[]; contacts: (Opt & { company_id: string | null })[]; members: Opt[]; canAssign: boolean; preset?: { company?: string; assignee?: string };
}) {
  const [state, action] = useActionState<FormState, FormData>(saveTicket, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, db: string | null | undefined) => (v ? v[k] ?? "" : db ?? "");
  const [company, setCompany] = useState(val("companyId", ticket?.company_id ?? preset?.company));
  const [priority, setPriority] = useState(val("priority", ticket?.priority ?? "media"));
  const [status, setStatus] = useState(val("status", ticket?.status ?? "aberto"));
  const round = useFormRound(state, (st) => { if (st.values) { setCompany(st.values.companyId ?? ""); setPriority(st.values.priority ?? "media"); setStatus(st.values.status ?? "aberto"); } });
  const own = contacts.filter((c) => c.company_id === company);
  const closing = status === "resolvido" || status === "encerrado";
  return (
    <form key={round} action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      {ticket && <input type="hidden" name="id" value={ticket.id} />}
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <div className="sm:col-span-2"><Field id="subject" label="Assunto *" error={fe.subject}><Input id="subject" name="subject" defaultValue={val("subject", ticket?.subject)} aria-invalid={!!fe.subject} maxLength={200} /></Field></div>
      <Field id="category" label="Categoria *" error={fe.category}>
        <NativeSelect id="category" name="category" defaultValue={val("category", ticket?.category)} aria-invalid={!!fe.category}>
          <option value="">Selecione…</option>
          {Object.entries(TICKET_CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field id="priority" label="Prioridade *" error={fe.priority} hint={!ticket ? `Prazo padrão: ${TICKET_SLA_LABEL[priority as keyof typeof TICKET_SLA_LABEL] ?? "—"}` : undefined}>
        <NativeSelect id="priority" name="priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
          {Object.entries(TICKET_PRIORITY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field id="companyId" label="Cliente" error={fe.companyId}>
        <NativeSelect id="companyId" name="companyId" value={company} onChange={(e) => setCompany(e.target.value)}>
          <option value="">Nenhum (interno)</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="contactId" label="Solicitante" error={fe.contactId}>
        <NativeSelect key={company} id="contactId" name="contactId" defaultValue={val("contactId", ticket?.contact_id)} disabled={!own.length}>
          <option value="">Não informado</option>
          {own.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      {canAssign && (
        <Field id="assigneeId" label="Responsável" error={fe.assigneeId}>
          <NativeSelect id="assigneeId" name="assigneeId" defaultValue={val("assigneeId", ticket?.assignee_id ?? preset?.assignee)}>
            <option value="">Sem responsável</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </NativeSelect>
        </Field>
      )}
      <Field id="dueAt" label="Prazo" error={fe.dueAt} hint={!ticket ? "Vazio = prazo padrão pela prioridade" : undefined}><Input id="dueAt" name="dueAt" type="datetime-local" defaultValue={val("dueAt", ticket?.due_local)} /></Field>
      {ticket && (
        <Field id="status" label="Status *" error={fe.status}>
          <NativeSelect id="status" name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
            {Object.entries(TICKET_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </NativeSelect>
        </Field>
      )}
      <div className="sm:col-span-2"><Field id="description" label="Descrição" error={fe.description}><Textarea id="description" name="description" rows={4} defaultValue={val("description", ticket?.description)} /></Field></div>
      {ticket && (closing || ticket.solution) && (
        <div className="sm:col-span-2"><Field id="solution" label={closing ? "Solução *" : "Solução"} error={fe.solution} hint="O que foi feito para resolver"><Textarea id="solution" name="solution" rows={3} defaultValue={val("solution", ticket.solution)} aria-invalid={!!fe.solution} /></Field></div>
      )}
      <div className="sm:col-span-2"><SubmitButton>{ticket ? "Salvar ticket" : "Abrir ticket"}</SubmitButton></div>
    </form>
  );
}
