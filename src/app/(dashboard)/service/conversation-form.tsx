"use client";
import { useActionState, useState } from "react";
import { openConversation } from "@/modules/operations/service";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { useFormRound } from "@/components/forms/use-form-round";
import { CHANNELS, TASK_PRIORITY } from "@/lib/validation/operations";
import type { FormState } from "@/lib/validation/form-state";

type Opt = { id: string; name: string };

export function ConversationForm({ companies, contacts, members, canAssign, me, preset }: {
  companies: Opt[]; contacts: (Opt & { company_id: string | null })[]; members: Opt[]; canAssign: boolean; me: string; preset?: { company?: string };
}) {
  const [state, action] = useActionState<FormState, FormData>(openConversation, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const [company, setCompany] = useState(v?.companyId ?? preset?.company ?? "");
  const round = useFormRound(state, (st) => setCompany(st.values?.companyId ?? ""));
  const own = company ? contacts.filter((c) => c.company_id === company) : contacts;
  return (
    <form key={round} action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <Field id="channel" label="Canal *" error={fe.channel}>
        <NativeSelect id="channel" name="channel" defaultValue={v?.channel ?? "whatsapp"}>
          {Object.entries(CHANNELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field id="priority" label="Prioridade *" error={fe.priority} hint="Prazo para responder: urgente 30 min, alta 2 h, média 4 h, baixa 1 dia">
        <NativeSelect id="priority" name="priority" defaultValue={v?.priority ?? "media"}>
          {Object.entries(TASK_PRIORITY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <div className="sm:col-span-2"><Field id="subject" label="Assunto *" error={fe.subject}><Input id="subject" name="subject" defaultValue={v?.subject ?? ""} aria-invalid={!!fe.subject} maxLength={200} /></Field></div>
      <Field id="companyId" label="Cliente" error={fe.companyId}>
        <NativeSelect id="companyId" name="companyId" value={company} onChange={(e) => setCompany(e.target.value)} aria-invalid={!!fe.companyId}>
          <option value="">Selecione…</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="contactId" label="Contato" error={fe.contactId}>
        <NativeSelect key={company} id="contactId" name="contactId" defaultValue={v?.contactId ?? ""}>
          <option value="">Não informado</option>
          {own.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      {canAssign && (
        <Field id="assigneeId" label="Responsável" error={fe.assigneeId}>
          <NativeSelect id="assigneeId" name="assigneeId" defaultValue={v?.assigneeId ?? me}>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </NativeSelect>
        </Field>
      )}
      <div className="sm:col-span-2"><Field id="firstMessage" label="O que o cliente disse" error={fe.firstMessage} hint="Cole a mensagem recebida (opcional)"><Textarea id="firstMessage" name="firstMessage" rows={3} defaultValue={v?.firstMessage ?? ""} /></Field></div>
      <div className="sm:col-span-2"><SubmitButton>Abrir atendimento</SubmitButton></div>
    </form>
  );
}
