"use client";
import { useActionState } from "react";
import { saveTask } from "@/modules/operations/tasks";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { useFormRound } from "@/components/forms/use-form-round";
import { TASK_PRIORITY, TASK_STATUS } from "@/lib/validation/operations";
import type { FormState } from "@/lib/validation/form-state";

type Opt = { id: string; name: string };
export type TaskValues = { id: string; title: string; description: string | null; assignee_id: string | null; company_id: string | null; project_id: string | null; deliverable_id: string | null; due_local: string; priority: string; status: string; is_shared: boolean };

export function TaskForm({ task, members, companies, projects, canAssign }: { task: TaskValues; members: Opt[]; companies: Opt[]; projects: Opt[]; canAssign: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(saveTask, {});
  const round = useFormRound(state);
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, db: string | null | undefined) => (v ? v[k] ?? "" : db ?? "");
  return (
    <form key={round} action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={task.id} />
      <input type="hidden" name="returnTo" value={`/tasks/${task.id}`} />
      {task.deliverable_id && <input type="hidden" name="deliverableId" value={task.deliverable_id} />}
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <div className="sm:col-span-2"><Field id="title" label="Tarefa *" error={fe.title}><Input id="title" name="title" defaultValue={val("title", task.title)} aria-invalid={!!fe.title} maxLength={200} /></Field></div>
      <Field id="status" label="Status" error={fe.status}>
        <NativeSelect id="status" name="status" defaultValue={val("status", task.status)}>{Object.entries(TASK_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect>
      </Field>
      <Field id="priority" label="Prioridade" error={fe.priority}>
        <NativeSelect id="priority" name="priority" defaultValue={val("priority", task.priority)}>{Object.entries(TASK_PRIORITY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect>
      </Field>
      <Field id="dueAt" label="Prazo" error={fe.dueAt}><Input id="dueAt" name="dueAt" type="datetime-local" defaultValue={val("dueAt", task.due_local)} aria-invalid={!!fe.dueAt} /></Field>
      {canAssign ? (
        <Field id="assigneeId" label="Responsável" error={fe.assigneeId}>
          <NativeSelect id="assigneeId" name="assigneeId" defaultValue={val("assigneeId", task.assignee_id)}>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</NativeSelect>
        </Field>
      ) : <div />}
      <Field id="projectId" label="Projeto" error={fe.projectId}>
        <NativeSelect id="projectId" name="projectId" defaultValue={val("projectId", task.project_id)}>
          <option value="">Sem projeto</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="companyId" label="Cliente" error={fe.companyId} hint="Com projeto, usamos o cliente do projeto.">
        <NativeSelect id="companyId" name="companyId" defaultValue={val("companyId", task.company_id)}>
          <option value="">Nenhum</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <div className="sm:col-span-2"><Field id="description" label="Detalhes" error={fe.description}><Textarea id="description" name="description" rows={3} defaultValue={val("description", task.description)} /></Field></div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="isShared" defaultChecked={v ? v.isShared === "on" : task.is_shared} className="size-4" />Compartilhar com a equipe (todos veem esta tarefa)</label>
      <div className="sm:col-span-2"><SubmitButton>Salvar tarefa</SubmitButton></div>
    </form>
  );
}
