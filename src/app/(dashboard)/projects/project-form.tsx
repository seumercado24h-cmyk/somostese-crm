"use client";
import { useActionState, useState } from "react";
import { saveProject } from "@/modules/operations/projects";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { useFormRound } from "@/components/forms/use-form-round";
import { PROJECT_STATUS } from "@/lib/validation/operations";
import type { FormState } from "@/lib/validation/form-state";

type Opt = { id: string; name: string };
export type ProjectValues = { id: string; name: string; company_id: string; contract_id: string | null; manager_id: string | null; status: string; start_date: string | null; due_date: string | null; description: string | null };

export function ProjectForm({ project, companies, contracts, members, preset }: {
  project?: ProjectValues; companies: Opt[]; contracts: (Opt & { company_id: string })[]; members: Opt[]; preset?: { company?: string; contract?: string; manager?: string };
}) {
  const [state, action] = useActionState<FormState, FormData>(saveProject, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, db: string | null | undefined) => (v ? v[k] ?? "" : db ?? "");
  const [company, setCompany] = useState(val("companyId", project?.company_id ?? preset?.company));
  const round = useFormRound(state, (st) => setCompany(st.values ? st.values.companyId ?? "" : company));
  const own = contracts.filter((k) => k.company_id === company);
  return (
    <form key={round} action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      {project && <input type="hidden" name="id" value={project.id} />}
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <div className="sm:col-span-2"><Field id="name" label="Nome do projeto *" error={fe.name} hint="Ex.: Lançamento coleção verão, Gestão de redes 2027"><Input id="name" name="name" defaultValue={val("name", project?.name)} aria-invalid={!!fe.name} maxLength={200} /></Field></div>
      <Field id="companyId" label="Cliente *" error={fe.companyId}>
        <NativeSelect id="companyId" name="companyId" value={company} onChange={(e) => setCompany(e.target.value)} aria-invalid={!!fe.companyId}>
          <option value="">Selecione…</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="contractId" label="Contrato" error={fe.contractId} hint={company && !own.length ? "Este cliente não tem contrato ativo." : undefined}>
        <NativeSelect key={company} id="contractId" name="contractId" defaultValue={val("contractId", project?.contract_id ?? preset?.contract)} disabled={!own.length} aria-invalid={!!fe.contractId}>
          <option value="">Sem contrato</option>
          {own.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="managerId" label="Responsável" error={fe.managerId}>
        <NativeSelect id="managerId" name="managerId" defaultValue={val("managerId", project?.manager_id ?? preset?.manager)}>
          <option value="">Sem responsável</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="status" label="Status *" error={fe.status}>
        <NativeSelect id="status" name="status" defaultValue={val("status", project?.status ?? "planejamento")}>
          {Object.entries(PROJECT_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field id="startDate" label="Início" error={fe.startDate}><Input id="startDate" name="startDate" type="date" defaultValue={val("startDate", project?.start_date)} /></Field>
      <Field id="dueDate" label="Prazo de entrega" error={fe.dueDate}><Input id="dueDate" name="dueDate" type="date" defaultValue={val("dueDate", project?.due_date)} aria-invalid={!!fe.dueDate} /></Field>
      <div className="sm:col-span-2"><Field id="description" label="Escopo e observações" error={fe.description}><Textarea id="description" name="description" rows={4} defaultValue={val("description", project?.description)} /></Field></div>
      <div className="sm:col-span-2"><SubmitButton>{project ? "Salvar projeto" : "Criar projeto"}</SubmitButton></div>
    </form>
  );
}
