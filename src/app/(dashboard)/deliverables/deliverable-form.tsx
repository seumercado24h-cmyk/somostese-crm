"use client";
import { useActionState, useState } from "react";
import { saveDeliverable } from "@/modules/operations/deliverables";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { useFormRound } from "@/components/forms/use-form-round";
import { DELIVERABLE_STATUS, DELIVERABLE_TYPES } from "@/lib/validation/operations";
import type { FormState } from "@/lib/validation/form-state";

type Opt = { id: string; name: string };
export type DeliverableValues = { id: string; title: string; company_id: string; project_id: string | null; type: string | null; status: string; assignee_id: string | null; due_date: string | null; link_url: string | null; description: string | null };

export function DeliverableForm({ deliverable, companies, projects, members, preset }: {
  deliverable?: DeliverableValues; companies: Opt[]; projects: (Opt & { company_id: string })[]; members: Opt[]; preset?: { company?: string; project?: string };
}) {
  const [state, action] = useActionState<FormState, FormData>(saveDeliverable, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, db: string | null | undefined) => (v ? v[k] ?? "" : db ?? "");
  const presetCompany = preset?.project ? projects.find((p) => p.id === preset.project)?.company_id : preset?.company;
  const [company, setCompany] = useState(val("companyId", deliverable?.company_id ?? presetCompany));
  const round = useFormRound(state, (st) => setCompany(st.values ? st.values.companyId ?? "" : company));
  const own = projects.filter((p) => p.company_id === company);
  return (
    <form key={round} action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      {deliverable && <input type="hidden" name="id" value={deliverable.id} />}
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <div className="sm:col-span-2"><Field id="title" label="Título da entrega *" error={fe.title} hint="Ex.: Carrossel lançamento — semana 1"><Input id="title" name="title" defaultValue={val("title", deliverable?.title)} aria-invalid={!!fe.title} maxLength={200} /></Field></div>
      <Field id="companyId" label="Cliente *" error={fe.companyId}>
        <NativeSelect id="companyId" name="companyId" value={company} onChange={(e) => setCompany(e.target.value)} aria-invalid={!!fe.companyId}>
          <option value="">Selecione…</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="projectId" label="Projeto" error={fe.projectId}>
        <NativeSelect key={company} id="projectId" name="projectId" defaultValue={val("projectId", deliverable?.project_id ?? preset?.project)} disabled={!own.length}>
          <option value="">Sem projeto</option>
          {own.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="type" label="Tipo" error={fe.type}>
        <NativeSelect id="type" name="type" defaultValue={val("type", deliverable?.type)}>
          <option value="">Selecione…</option>
          {DELIVERABLE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          {deliverable?.type && !DELIVERABLE_TYPES.includes(deliverable.type as (typeof DELIVERABLE_TYPES)[number]) && <option value={deliverable.type}>{deliverable.type}</option>}
        </NativeSelect>
      </Field>
      <Field id="status" label="Etapa *" error={fe.status}>
        <NativeSelect id="status" name="status" defaultValue={val("status", deliverable?.status ?? "a_fazer")}>
          {Object.entries(DELIVERABLE_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field id="assigneeId" label="Responsável" error={fe.assigneeId}>
        <NativeSelect id="assigneeId" name="assigneeId" defaultValue={val("assigneeId", deliverable?.assignee_id)}>
          <option value="">Sem responsável</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="dueDate" label="Prazo" error={fe.dueDate}><Input id="dueDate" name="dueDate" type="date" defaultValue={val("dueDate", deliverable?.due_date)} /></Field>
      <div className="sm:col-span-2"><Field id="linkUrl" label="Link do arquivo" error={fe.linkUrl} hint="Drive, Figma, Canva… onde o cliente vê a peça"><Input id="linkUrl" name="linkUrl" type="url" inputMode="url" placeholder="https://" defaultValue={val("linkUrl", deliverable?.link_url)} aria-invalid={!!fe.linkUrl} /></Field></div>
      <div className="sm:col-span-2"><Field id="description" label="Detalhes" error={fe.description}><Textarea id="description" name="description" rows={3} defaultValue={val("description", deliverable?.description)} /></Field></div>
      <div className="sm:col-span-2"><SubmitButton>{deliverable ? "Salvar entrega" : "Criar entrega"}</SubmitButton></div>
    </form>
  );
}
