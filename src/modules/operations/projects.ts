"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { projectSchema } from "@/lib/validation/operations";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "@/modules/commercial/shared";

export async function saveProject(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "projects.update" : "projects.create");
  if (!g.ok) return g.state;
  const parsed = projectSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const supabase = await createClient();
  if (d.contractId) {
    const { data: k } = await supabase.from("contracts").select("company_id").eq("id", d.contractId).maybeSingle();
    if (!k || k.company_id !== d.companyId) return { fieldErrors: { contractId: "Este contrato é de outra empresa" }, values: formValues(fd) };
  }
  const row = { name: d.name, company_id: d.companyId, contract_id: d.contractId, manager_id: d.managerId, status: d.status, start_date: d.startDate, due_date: d.dueDate, description: d.description };
  if (id) {
    const { error } = await supabase.from("projects").update(row).eq("id", id);
    if (error) return { error: dbErrorMessage(error, "Não foi possível salvar o projeto."), values: formValues(fd) };
    revalidatePath(`/projects/${id}`);
    revalidatePath("/projects");
    return { ok: true, message: "Projeto atualizado." };
  }
  const { data, error } = await supabase.from("projects").insert(row).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error, "Não foi possível criar o projeto."), values: formValues(fd) };
  revalidatePath("/projects");
  revalidatePath(`/companies/${d.companyId}`);
  redirect(`/projects/${data.id}?novo=1`);
}

export async function deleteProject(fd: FormData): Promise<void> {
  const g = await guard("projects.delete");
  if (!g.ok) return;
  const id = String(fd.get("id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) redirect(`/projects/${id}?erro=excluir`);
  revalidatePath("/projects");
  redirect("/projects?excluido=1");
}
