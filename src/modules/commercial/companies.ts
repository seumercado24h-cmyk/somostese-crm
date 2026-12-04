"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { companySchema, contactSchema, interactionSchema } from "@/lib/validation/commercial";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "./shared";
import { todayIso } from "@/lib/formatting";

function companyRow(d: ReturnType<typeof companySchema.parse>) {
  return {
    legal_name: d.legalName, trade_name: d.tradeName, cnpj: d.cnpj, state_registration: d.stateRegistration,
    segment: d.segment, size: d.size, status: d.status, classification: d.classification,
    account_owner_id: d.accountOwnerId, source: d.source, website: d.website, instagram: d.instagram,
    zip: d.zip, street: d.street, number: d.number, district: d.district, city: d.city, state: d.state, notes: d.notes,
  };
}

export async function saveCompany(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "companies.update" : "companies.create");
  if (!g.ok) return g.state;
  const parsed = companySchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const row = companyRow(parsed.data);
  const supabase = await createClient();

  if (id) {
    const { data: before } = await supabase.from("companies").select("status, customer_since, churned_at").eq("id", id).single();
    const extra: Record<string, unknown> = {};
    if (before && before.status !== row.status) {
      if (row.status === "cliente" && !before.customer_since) extra.customer_since = todayIso();
      if (row.status === "cliente") extra.churned_at = null;
      if (row.status === "ex_cliente" && before.status === "cliente") extra.churned_at = todayIso();
    }
    const { error } = await supabase.from("companies").update({ ...row, ...extra }).eq("id", id);
    if (error) return { error: dbErrorMessage(error, "Não foi possível salvar a empresa."), fieldErrors: error.code === "23505" ? { cnpj: "CNPJ já cadastrado" } : undefined, values: formValues(fd) };
    revalidatePath(`/companies/${id}`);
    revalidatePath("/companies");
    redirect(`/companies/${id}?salvo=1`);
  }

  const insert = { ...row, ...(row.status === "cliente" ? { customer_since: todayIso() } : {}) };
  const { data, error } = await supabase.from("companies").insert(insert).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error, "Não foi possível cadastrar a empresa."), fieldErrors: error?.code === "23505" ? { cnpj: "CNPJ já cadastrado" } : undefined, values: formValues(fd) };
  revalidatePath("/companies");
  redirect(`/companies/${data.id}?novo=1`);
}

export async function deleteCompany(fd: FormData) {
  const g = await guard("companies.delete");
  if (!g.ok) return;
  const id = String(fd.get("id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.from("companies").delete().eq("id", id);
  if (error) redirect(`/companies/${id}?erro=${encodeURIComponent(dbErrorMessage(error, "Não foi possível excluir."))}`);
  revalidatePath("/companies");
  redirect("/companies?excluida=1");
}

export async function saveContact(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "contacts.update" : "contacts.create");
  if (!g.ok) return g.state;
  const parsed = contactSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const row = {
    company_id: d.companyId, full_name: d.fullName, job_title: d.jobTitle, phone: d.phone, whatsapp: d.whatsapp,
    email: d.email, cpf: d.cpf, is_primary: d.isPrimary, is_authorized: d.isAuthorized, notes: d.notes,
  };
  const supabase = await createClient();
  if (d.isPrimary && d.companyId) {
    // Só um contato principal por empresa: o novo assume o lugar.
    let q = supabase.from("contacts").update({ is_primary: false }).eq("company_id", d.companyId).eq("is_primary", true);
    if (id) q = q.neq("id", id);
    await q;
  }
  const { error } = id ? await supabase.from("contacts").update(row).eq("id", id) : await supabase.from("contacts").insert(row);
  if (error) return { error: dbErrorMessage(error, "Não foi possível salvar o contato."), values: formValues(fd) };
  revalidatePath("/contacts");
  if (d.companyId) revalidatePath(`/companies/${d.companyId}`);
  return { ok: true, message: id ? "Contato atualizado." : "Contato cadastrado." };
}

export async function deleteContact(fd: FormData) {
  const g = await guard("contacts.delete");
  if (!g.ok) return;
  const supabase = await createClient();
  const id = String(fd.get("id") ?? "");
  const { data } = await supabase.from("contacts").delete().eq("id", id).select("company_id").maybeSingle();
  revalidatePath("/contacts");
  if (data?.company_id) revalidatePath(`/companies/${data.company_id}`);
}

export async function addInteraction(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("interactions.create");
  if (!g.ok) return g.state;
  const parsed = interactionSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("interactions").insert({
    company_id: d.companyId, lead_id: d.leadId, opportunity_id: d.opportunityId, contact_id: d.contactId,
    type: d.type, summary: d.summary, occurred_at: d.occurredAt, profile_id: g.session.user.id,
  });
  if (error) return { error: dbErrorMessage(error, "Não foi possível registrar."), values: formValues(fd) };
  if (d.companyId) revalidatePath(`/companies/${d.companyId}`);
  if (d.leadId) revalidatePath(`/leads/${d.leadId}`);
  if (d.opportunityId) revalidatePath(`/opportunities/${d.opportunityId}`);
  return { ok: true, message: "Registro adicionado ao histórico." };
}
