"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DELIVERABLE_STATUS, approvalSchema, deliverableSchema } from "@/lib/validation/operations";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "@/modules/commercial/shared";

function touch(id?: string | null, projectId?: string | null) {
  revalidatePath("/deliverables");
  if (id) revalidatePath(`/deliverables/${id}`);
  if (projectId) revalidatePath(`/projects/${projectId}`);
}

export async function saveDeliverable(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "deliverables.update" : "deliverables.create");
  if (!g.ok) return g.state;
  const parsed = deliverableSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const row = { title: d.title, company_id: d.companyId, project_id: d.projectId, type: d.type, status: d.status, assignee_id: d.assigneeId, due_date: d.dueDate, link_url: d.linkUrl, description: d.description };
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("deliverables").update(row).eq("id", id);
    if (error) return { error: dbErrorMessage(error, "Não foi possível salvar a entrega."), values: formValues(fd) };
    touch(id, d.projectId);
    return { ok: true, message: "Entrega atualizada." };
  }
  const { data, error } = await supabase.from("deliverables").insert(row).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error, "Não foi possível criar a entrega."), values: formValues(fd) };
  touch(null, d.projectId);
  redirect(`/deliverables/${data.id}?novo=1`);
}

/** Mudança rápida de status (quadro de entregas). */
export async function moveDeliverable(id: string, status: string): Promise<{ ok: boolean; error?: string }> {
  const g = await guard("deliverables.update");
  if (!g.ok) return { ok: false, error: g.state.error };
  if (!(status in DELIVERABLE_STATUS)) return { ok: false, error: "Status inválido" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("deliverables").update({ status }).eq("id", id).select("project_id").maybeSingle();
  if (error || !data) return { ok: false, error: dbErrorMessage(error, "Não foi possível mover a entrega.") };
  touch(id, data.project_id);
  return { ok: true };
}

/** Registra o retorno do cliente (aprovou, pediu ajustes ou foi enviada). A entrega muda de status sozinha. */
export async function registerApproval(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("deliverables.update");
  if (!g.ok) return g.state;
  const parsed = approvalSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const supabase = await createClient();
  const { data: del } = await supabase.from("deliverables").select("id, company_id, project_id, status").eq("id", d.deliverableId).maybeSingle();
  if (!del) return { error: "Entrega não encontrada." };
  if (del.status === "entregue") return { error: "Esta entrega já foi concluída." };
  if (d.contactId) {
    const { data: c } = await supabase.from("contacts").select("company_id").eq("id", d.contactId).maybeSingle();
    if (!c || c.company_id !== del.company_id) return { fieldErrors: { contactId: "Contato de outra empresa" }, values: formValues(fd) };
  }
  const { error } = await supabase.from("approvals").insert({ deliverable_id: d.deliverableId, contact_id: d.contactId, status: d.status, comments: d.comments });
  if (error) return { error: dbErrorMessage(error, "Não foi possível registrar a aprovação."), values: formValues(fd) };
  touch(del.id, del.project_id);
  return { ok: true, message: d.status === "aprovado" ? "Aprovação registrada." : d.status === "reprovado" ? "Pedido de ajustes registrado." : "Envio ao cliente registrado." };
}

export async function deleteDeliverable(fd: FormData): Promise<void> {
  const g = await guard("deliverables.delete");
  if (!g.ok) return;
  const id = String(fd.get("id") ?? "");
  const supabase = await createClient();
  const { data } = await supabase.from("deliverables").delete().eq("id", id).select("project_id").maybeSingle();
  touch(null, data?.project_id);
  redirect("/deliverables?excluida=1");
}
