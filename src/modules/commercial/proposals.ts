"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { proposalItemSchema, proposalSchema } from "@/lib/validation/commercial";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "./shared";

const LOCKED = ["aceita"];

export async function saveProposal(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "proposals.update" : "proposals.create");
  if (!g.ok) return g.state;
  const parsed = proposalSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const row = { title: d.title, company_id: d.companyId, opportunity_id: d.opportunityId, valid_until: d.validUntil, contract_months: d.contractMonths, conditions: d.conditions, notes: d.notes };
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("proposals").update(row).eq("id", id).not("status", "in", `(${LOCKED.join(",")})`);
    if (error) return { error: dbErrorMessage(error, "Não foi possível salvar a proposta."), values: formValues(fd) };
    revalidatePath(`/proposals/${id}`);
    return { ok: true, message: "Proposta atualizada." };
  }
  const { data, error } = await supabase.from("proposals").insert({ ...row, owner_id: g.session.user.id }).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error, "Não foi possível criar a proposta."), values: formValues(fd) };
  revalidatePath("/proposals");
  redirect(`/proposals/${data.id}?nova=1`);
}

export async function addProposalItem(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("proposals.update");
  if (!g.ok) return g.state;
  const proposalId = String(fd.get("proposalId") ?? "");
  const parsed = proposalItemSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  if (d.discount > d.quantity * d.unitPrice) return { fieldErrors: { discount: "O desconto não pode ser maior que o valor do item" }, values: formValues(fd) };
  const supabase = await createClient();
  const { data: p } = await supabase.from("proposals").select("status").eq("id", proposalId).maybeSingle();
  if (!p) return { error: "Proposta não encontrada." };
  if (LOCKED.includes(p.status)) return { error: "Proposta aceita não pode ser alterada." };
  const { error } = await supabase.from("proposal_items").insert({
    proposal_id: proposalId, service_id: d.serviceId, description: d.description, billing_type: d.billingType,
    quantity: d.quantity, unit_price: d.unitPrice, discount: d.discount,
  });
  if (error) return { error: dbErrorMessage(error, "Não foi possível adicionar o item."), values: formValues(fd) };
  revalidatePath(`/proposals/${proposalId}`);
  return { ok: true, message: "Item adicionado." };
}

export async function deleteProposalItem(fd: FormData) {
  const g = await guard("proposals.update");
  if (!g.ok) return;
  const id = String(fd.get("id") ?? "");
  const proposalId = String(fd.get("proposalId") ?? "");
  const supabase = await createClient();
  const { data: p } = await supabase.from("proposals").select("status").eq("id", proposalId).maybeSingle();
  if (!p || LOCKED.includes(p.status)) return;
  await supabase.from("proposal_items").delete().eq("id", id).eq("proposal_id", proposalId);
  revalidatePath(`/proposals/${proposalId}`);
}

/** Muda o status manualmente (enviada, recusada, expirada, rascunho). "Aceita" só acontece ao registrar a venda. */
export async function setProposalStatus(fd: FormData) {
  const g = await guard("proposals.update");
  if (!g.ok) return;
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  if (!["rascunho", "enviada", "recusada", "expirada"].includes(status)) return;
  const supabase = await createClient();
  if (status === "enviada") {
    const { count } = await supabase.from("proposal_items").select("id", { count: "exact", head: true }).eq("proposal_id", id);
    if (!count) redirect(`/proposals/${id}?erro=${encodeURIComponent("Adicione pelo menos um item antes de enviar.")}`);
  }
  await supabase
    .from("proposals")
    .update({ status, ...(status === "enviada" ? { sent_at: new Date().toISOString() } : {}) })
    .eq("id", id)
    .neq("status", "aceita");
  revalidatePath(`/proposals/${id}`);
  revalidatePath("/proposals");
}
