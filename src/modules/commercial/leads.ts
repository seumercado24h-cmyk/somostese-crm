"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { convertLeadSchema, leadSchema } from "@/lib/validation/commercial";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "./shared";

export async function saveLead(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "leads.update" : "leads.create");
  if (!g.ok) return g.state;
  const raw = Object.fromEntries(fd);
  // "auto": a automação de rodízio escolhe o vendedor (só no cadastro).
  const auto = !id && raw.ownerId === "auto";
  if (auto) raw.ownerId = "";
  const parsed = leadSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const row = {
    name: d.name, company_name: d.companyName, cnpj: d.cnpj, phone: d.phone, whatsapp: d.whatsapp, email: d.email,
    source: d.source, service_interest_id: d.serviceInterestId, owner_id: d.ownerId ?? (auto ? null : g.session.user.id),
    temperature: d.temperature, priority: d.priority, notes: d.notes,
    ...(id ? { status: d.status } : {}),
  };
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("leads").update(row).eq("id", id).neq("status", "convertido");
    if (error) return { error: dbErrorMessage(error, "Não foi possível salvar o lead."), values: formValues(fd) };
    revalidatePath(`/leads/${id}`);
    revalidatePath("/leads");
    return { ok: true, message: "Lead atualizado." };
  }
  const { data, error } = await supabase.from("leads").insert(row).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error, "Não foi possível cadastrar o lead."), values: formValues(fd) };
  revalidatePath("/leads");
  redirect(`/leads/${data.id}?novo=1`);
}

export async function setLeadStatus(fd: FormData) {
  const g = await guard("leads.update");
  if (!g.ok) return;
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  if (!["novo", "em_contato", "qualificado", "desqualificado"].includes(status)) return;
  const supabase = await createClient();
  await supabase.from("leads").update({ status }).eq("id", id).neq("status", "convertido");
  revalidatePath("/leads");
  revalidatePath(`/leads/${id}`);
}

export async function convertLead(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("leads.update");
  if (!g.ok) return g.state;
  const parsed = convertLeadSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("convert_lead", {
    p_lead: d.id, p_create_opportunity: d.createOpportunity, p_opportunity_title: d.opportunityTitle ?? "",
    p_amount: d.amount, p_recurring: d.recurring,
  });
  if (error || !data) return { error: dbErrorMessage(error, "Não foi possível converter o lead."), values: formValues(fd) };
  const r = data as { company_id: string; opportunity_id: string | null };
  revalidatePath("/leads");
  revalidatePath("/companies");
  revalidatePath("/opportunities");
  redirect(`/companies/${r.company_id}?novo=1`);
}

export async function deleteLead(fd: FormData) {
  const g = await guard("leads.delete");
  if (!g.ok) return;
  const supabase = await createClient();
  await supabase.from("leads").delete().eq("id", String(fd.get("id") ?? ""));
  revalidatePath("/leads");
  redirect("/leads");
}
