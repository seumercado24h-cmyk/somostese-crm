"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TASK_STATUS, taskSchema } from "@/lib/validation/operations";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "@/modules/commercial/shared";

function touch(projectId?: string | null, deliverableId?: string | null) {
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  if (projectId) revalidatePath(`/projects/${projectId}`);
  if (deliverableId) revalidatePath(`/deliverables/${deliverableId}`);
}

export async function saveTask(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "tasks.update" : "tasks.create");
  if (!g.ok) return g.state;
  const parsed = taskSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  // Quem não vê tarefas da equipe só pode criar para si mesmo (senão a tarefa sumiria da própria lista).
  const me = g.session.profile.id;
  const assignee = g.session.permissions.has("tasks.read_all") ? d.assigneeId ?? me : me;
  const row: Record<string, unknown> = {
    title: d.title, description: d.description, assignee_id: assignee, company_id: d.companyId, project_id: d.projectId,
    deliverable_id: d.deliverableId, due_at: d.dueAt, priority: d.priority, status: d.status, is_shared: d.isShared,
  };
  const supabase = await createClient();
  if (id) {
    if (!g.session.permissions.has("tasks.read_all")) delete row.assignee_id;
    const { error } = await supabase.from("tasks").update(row).eq("id", id);
    if (error) return { error: dbErrorMessage(error, "Não foi possível salvar a tarefa."), values: formValues(fd) };
    touch(d.projectId, d.deliverableId);
    revalidatePath(`/tasks/${id}`);
    return { ok: true, message: "Tarefa atualizada." };
  }
  const { error } = await supabase.from("tasks").insert(row);
  if (error) return { error: dbErrorMessage(error, "Não foi possível criar a tarefa."), values: formValues(fd) };
  touch(d.projectId, d.deliverableId);
  const back = String(fd.get("returnTo") ?? "");
  if (back.startsWith("/") && !back.startsWith("//")) return { ok: true, message: "Tarefa criada." };
  redirect("/tasks?criada=1");
}

/** Marca/desmarca conclusão direto da lista. */
export async function setTaskStatus(id: string, status: keyof typeof TASK_STATUS): Promise<{ ok: boolean; error?: string }> {
  const g = await guard("tasks.update");
  if (!g.ok) return { ok: false, error: g.state.error };
  if (!(status in TASK_STATUS)) return { ok: false, error: "Status inválido" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").update({ status }).eq("id", id).select("project_id, deliverable_id").maybeSingle();
  if (error || !data) return { ok: false, error: dbErrorMessage(error, "Não foi possível atualizar a tarefa.") };
  touch(data.project_id, data.deliverable_id);
  return { ok: true };
}

export async function deleteTask(fd: FormData): Promise<void> {
  const g = await guard("tasks.delete");
  if (!g.ok) return;
  const id = String(fd.get("id") ?? "");
  const supabase = await createClient();
  const { data } = await supabase.from("tasks").delete().eq("id", id).select("project_id, deliverable_id").maybeSingle();
  touch(data?.project_id, data?.deliverable_id);
  redirect("/tasks?excluida=1");
}
