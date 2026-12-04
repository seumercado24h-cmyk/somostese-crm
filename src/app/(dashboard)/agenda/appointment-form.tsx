"use client";
import { useActionState, useState } from "react";
import { saveAppointment } from "@/modules/operations/agenda";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { useFormRound } from "@/components/forms/use-form-round";
import { APPOINTMENT_TYPES } from "@/lib/validation/operations";
import type { FormState } from "@/lib/validation/form-state";

type Opt = { id: string; name: string };
export type AppointmentValues = { id: string; title: string; type: string; starts_local: string; ends_local: string; location: string | null; owner_id: string | null; company_id: string | null; contact_id: string | null; description: string | null };

export function AppointmentForm({ appointment, companies, contacts, members, canAssign, preset }: {
  appointment?: AppointmentValues; companies: Opt[]; contacts: (Opt & { company_id: string | null })[]; members: Opt[]; canAssign: boolean; preset?: { start?: string; owner?: string; company?: string };
}) {
  const [state, action] = useActionState<FormState, FormData>(saveAppointment, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, db: string | null | undefined) => (v ? v[k] ?? "" : db ?? "");
  const [company, setCompany] = useState(val("companyId", appointment?.company_id ?? preset?.company));
  const round = useFormRound(state, (st) => setCompany(st.values?.companyId ?? ""));
  const own = contacts.filter((c) => c.company_id === company);
  return (
    <form key={round} action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      {appointment && <input type="hidden" name="id" value={appointment.id} />}
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <div className="sm:col-span-2"><Field id="title" label="Título *" error={fe.title}><Input id="title" name="title" defaultValue={val("title", appointment?.title)} aria-invalid={!!fe.title} maxLength={200} /></Field></div>
      <Field id="type" label="Tipo *" error={fe.type}>
        <NativeSelect id="type" name="type" defaultValue={val("type", appointment?.type ?? "reuniao")}>
          {Object.entries(APPOINTMENT_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      {canAssign ? (
        <Field id="ownerId" label="De quem é" error={fe.ownerId}>
          <NativeSelect id="ownerId" name="ownerId" defaultValue={val("ownerId", appointment?.owner_id ?? preset?.owner)}>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </NativeSelect>
        </Field>
      ) : <div className="hidden sm:block" />}
      <Field id="startsAt" label="Início *" error={fe.startsAt}><Input id="startsAt" name="startsAt" type="datetime-local" defaultValue={val("startsAt", appointment?.starts_local ?? preset?.start)} aria-invalid={!!fe.startsAt} /></Field>
      <Field id="endsAt" label="Fim" error={fe.endsAt}><Input id="endsAt" name="endsAt" type="datetime-local" defaultValue={val("endsAt", appointment?.ends_local)} aria-invalid={!!fe.endsAt} /></Field>
      <Field id="companyId" label="Cliente" error={fe.companyId}>
        <NativeSelect id="companyId" name="companyId" value={company} onChange={(e) => setCompany(e.target.value)}>
          <option value="">Nenhum</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="contactId" label="Contato" error={fe.contactId}>
        <NativeSelect key={company} id="contactId" name="contactId" defaultValue={val("contactId", appointment?.contact_id)} disabled={!own.length}>
          <option value="">Nenhum</option>
          {own.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <div className="sm:col-span-2"><Field id="location" label="Local ou link" error={fe.location}><Input id="location" name="location" defaultValue={val("location", appointment?.location)} placeholder="Endereço, Google Meet, estúdio…" maxLength={300} /></Field></div>
      <div className="sm:col-span-2"><Field id="description" label="Pauta / observações" error={fe.description}><Textarea id="description" name="description" rows={3} defaultValue={val("description", appointment?.description)} /></Field></div>
      <div className="sm:col-span-2"><SubmitButton>{appointment ? "Salvar compromisso" : "Agendar"}</SubmitButton></div>
    </form>
  );
}
