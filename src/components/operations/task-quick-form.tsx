"use client";
import { useActionState, useState } from "react";
import { saveTask } from "@/modules/operations/tasks";
import { Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { TASK_PRIORITY } from "@/lib/validation/operations";
import type { FormState } from "@/lib/validation/form-state";

/** Adição rápida de tarefa (título, responsável, prazo e prioridade) dentro de um projeto, entrega ou da lista. */
export function TaskQuickForm({ members, me, canAssign, projectId, deliverableId, companyId, returnTo }: {
  members: { id: string; name: string }[]; me: string; canAssign: boolean; projectId?: string; deliverableId?: string; companyId?: string; returnTo: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveTask, {});
  const [seen, setSeen] = useState(state);
  const [round, setRound] = useState(0);
  if (state !== seen) { setSeen(state); setRound((r) => r + 1); }
  const fe = state.fieldErrors ?? {};
  const v = state.ok ? undefined : state.values;
  return (
    <form key={round} action={action} noValidate className="grid gap-2 rounded-[var(--radius-control)] border border-dashed border-border p-3 sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-start">
      <input type="hidden" name="returnTo" value={returnTo} />
      {projectId && <input type="hidden" name="projectId" value={projectId} />}
      {deliverableId && <input type="hidden" name="deliverableId" value={deliverableId} />}
      {companyId && <input type="hidden" name="companyId" value={companyId} />}
      <div>
        <label htmlFor="qt-title" className="sr-only">Nova tarefa</label>
        <Input id="qt-title" name="title" defaultValue={v?.title ?? ""} placeholder="Nova tarefa…" aria-invalid={!!fe.title} aria-describedby={fe.title ? "qt-title-err" : undefined} className="h-10" />
        {fe.title && <p id="qt-title-err" className="mt-1 text-xs text-destructive">{fe.title}</p>}
        {state.error && <p role="alert" className="mt-1 text-xs text-destructive">{state.error}</p>}
      </div>
      {canAssign ? (
        <div>
          <label htmlFor="qt-assignee" className="sr-only">Responsável</label>
          <NativeSelect id="qt-assignee" name="assigneeId" defaultValue={v?.assigneeId ?? me} className="h-10 sm:w-44">
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </NativeSelect>
        </div>
      ) : <span className="hidden sm:block" />}
      <div>
        <label htmlFor="qt-due" className="sr-only">Prazo</label>
        <Input id="qt-due" name="dueAt" type="date" defaultValue={v?.dueAt ?? ""} className="h-10 sm:w-40" aria-invalid={!!fe.dueAt} />
      </div>
      <div>
        <label htmlFor="qt-priority" className="sr-only">Prioridade</label>
        <NativeSelect id="qt-priority" name="priority" defaultValue={v?.priority ?? "media"} className="h-10 sm:w-32">
          {Object.entries(TASK_PRIORITY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </div>
      <SubmitButton size="sm" className="h-10">Adicionar</SubmitButton>
      {state.ok && <p role="status" className="text-xs text-success sm:col-span-5">{state.message}</p>}
    </form>
  );
}
