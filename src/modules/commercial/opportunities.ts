"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { opportunitySchema } from "@/lib/validation/commercial";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "./shared";

export async function saveOpportunity(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "opportunities.update" : "opportunities.create");
  if (!g.ok) return g.state;
  const parsed = opportunitySchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const supabase = await createClient();
  const { data: stage } = await supabase.from("pipeline_stages").select("is_won, is_lost, probability").eq("id", d.stageId).maybeSingle();
  if (!stage) return { fieldErrors: { stageId: "Etapa inválida" }, values: formValues(fd) };
  if (stage.is_won || stage.is_lost) return { fieldErrors: { stageId: "Para ganhar use “Registrar venda”; para perder, “Marcar como perdida”." }, values: formValues(fd) };
  const row = {
    title: d.title, company_id: d.companyId, contact_id: d.contactId, stage_id: d.stageId, owner_id: d.ownerId ?? g.session.user.id,
    amount: d.amount, recurring_amount: d.recurringAmount, expected_close_date: d.expectedCloseDate, notes: d.notes, probability: stage.probability,
  };
  if (id) {
    const { error } = await supabase.from("opportunities").update(row).eq("id", id).eq("status", "aberta");
    if (error) return { error: dbErrorMessage(error, "Não foi possível salvar a negociação."), values: formValues(fd) };
    revalidatePath(`/opportunities/${id}`);
    revalidatePath("/opportunities");
    return { ok: true, message: "Negociação atualizada." };
  }
  const { data, error } = await supabase.from("opportunities").insert(row).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error, "Não foi possível criar a negociação."), values: formValues(fd) };
  revalidatePath("/opportunities");
  revalidatePath(`/companies/${d.companyId}`);
  redirect(`/opportunities?nova=1`);
}

export async function loseOpportunity(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("opportunities.update");
  if (!g.ok) return g.state;
  const id = String(fd.get("id") ?? "");
  const reason = String(fd.get("lostReason") ?? "").trim();
  if (reason.length < 3) return { fieldErrors: { lostReason: "Informe o motivo da perda" } };
  const supabase = await createClient();
  const { data: stage } = await supabase.from("pipeline_stages").select("id").eq("is_lost", true).order("position").limit(1).maybeSingle();
  const { error } = await supabase
    .from("opportunities")
    .update({ status: "perdida", lost_reason: reason.slice(0, 500), closed_at: new Date().toISOString(), probability: 0, ...(stage ? { stage_id: stage.id } : {}) })
    .eq("id", id)
    .eq("status", "aberta");
  if (error) return { error: dbErrorMessage(error, "Não foi possível encerrar a negociação.") };
  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${id}`);
  return { ok: true, message: "Negociação marcada como perdida." };
}

export async function reopenOpportunity(fd: FormData) {
  const g = await guard("opportunities.update");
  if (!g.ok) return;
  const id = String(fd.get("id") ?? "");
  const supabase = await createClient();
  const { data: stage } = await supabase.from("pipeline_stages").select("id, probability").eq("is_won", false).eq("is_lost", false).order("position", { ascending: false }).limit(1).maybeSingle();
  if (!stage) return;
  await supabase.from("opportunities").update({ status: "aberta", closed_at: null, lost_reason: null, stage_id: stage.id, probability: stage.probability }).eq("id", id).eq("status", "perdida");
  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${id}`);
}

/** Arrastar no kanban: move para outra etapa aberta e devolve o resultado para a tela. */
export async function moveOpportunityTo(id: string, stageId: string): Promise<{ ok: boolean; error?: string }> {
  const g = await guard("opportunities.update");
  if (!g.ok) return { ok: false, error: g.state.error };
  const supabase = await createClient();
  const { data: stage } = await supabase.from("pipeline_stages").select("is_won, is_lost, probability").eq("id", stageId).maybeSingle();
  if (!stage || stage.is_won || stage.is_lost) return { ok: false, error: "Etapa inválida." };
  const { data, error } = await supabase.from("opportunities").update({ stage_id: stageId, probability: stage.probability }).eq("id", id).eq("status", "aberta").select("id");
  if (error || !data?.length) return { ok: false, error: dbErrorMessage(error, "Não foi possível mover a negociação.") };
  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${id}`);
  return { ok: true };
}
