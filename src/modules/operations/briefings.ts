"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BRIEFING_KEYS, briefingSchema } from "@/lib/validation/operations";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "@/modules/commercial/shared";

export async function saveBriefing(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "briefings.update" : "briefings.create");
  if (!g.ok) return g.state;
  const parsed = briefingSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data as Record<string, string | null> & { title: string; companyId: string; projectId: string | null; ownerId: string | null; status: string };
  const supabase = await createClient();
  if (d.projectId) {
    const { data: p } = await supabase.from("projects").select("company_id").eq("id", d.projectId).maybeSingle();
    if (!p || p.company_id !== d.companyId) return { fieldErrors: { projectId: "Projeto de outro cliente" }, values: formValues(fd) };
  }
  const content = Object.fromEntries(BRIEFING_KEYS.filter((k) => d[k]).map((k) => [k, d[k]]));
  const row = { title: d.title, company_id: d.companyId, project_id: d.projectId, owner_id: d.ownerId, status: d.status, content };
  if (id) {
    const { error } = await supabase.from("briefings").update(row).eq("id", id);
    if (error) return { error: dbErrorMessage(error, "Não foi possível salvar o briefing."), values: formValues(fd) };
    revalidatePath(`/briefings/${id}`);
    revalidatePath("/briefings");
    return { ok: true, message: "Briefing salvo." };
  }
  const { data, error } = await supabase.from("briefings").insert(row).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error, "Não foi possível criar o briefing."), values: formValues(fd) };
  revalidatePath("/briefings");
  redirect(`/briefings/${data.id}?novo=1`);
}

export async function deleteBriefing(fd: FormData): Promise<void> {
  const g = await guard("briefings.delete");
  if (!g.ok) return;
  const id = String(fd.get("id") ?? "");
  const supabase = await createClient();
  await supabase.from("briefings").delete().eq("id", id);
  revalidatePath("/briefings");
  redirect("/briefings?excluido=1");
}
