"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { contractSchema, saleSchema } from "@/lib/validation/commercial";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "./shared";

export async function registerSale(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("sales.create");
  if (!g.ok) return g.state;
  const parsed = saleSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  if (d.recurring > 0 && !d.description) return { fieldErrors: { description: "Descreva o serviço mensal (vira o nome do contrato)" }, values: formValues(fd) };
  const supabase = await createClient();
  const { error } = await supabase.rpc("register_sale", {
    p_company: d.companyId, p_opportunity: d.opportunityId, p_proposal: d.proposalId, p_seller: d.sellerId,
    p_one_time: d.oneTime, p_recurring: d.recurring, p_sold_at: d.soldAt, p_contract_months: d.contractMonths,
    p_description: d.description, p_notes: d.notes,
  });
  if (error) return { error: dbErrorMessage(error, "Não foi possível registrar a venda."), values: formValues(fd) };
  for (const p of ["/sales", "/opportunities", "/proposals", "/contracts", "/clients", "/companies", "/dashboard", `/companies/${d.companyId}`]) revalidatePath(p);
  redirect(`/companies/${d.companyId}?venda=1`);
}

export async function cancelSale(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("sales.update");
  if (!g.ok) return g.state;
  const id = String(fd.get("id") ?? "");
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) return { fieldErrors: { reason: "Informe o motivo do cancelamento" } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_sale", { p_sale: id, p_reason: reason.slice(0, 500) });
  if (error) return { error: dbErrorMessage(error, "Não foi possível cancelar a venda.") };
  for (const p of ["/sales", "/contracts", "/clients", "/dashboard"]) revalidatePath(p);
  return { ok: true, message: "Venda cancelada. Contrato e fee mensal ligados a ela também foram cancelados." };
}

export async function saveContract(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "contracts.update" : "contracts.create");
  if (!g.ok) return g.state;
  const parsed = contractSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const row = {
    company_id: d.companyId, title: d.title, number: d.number, status: d.status, start_date: d.startDate, end_date: d.endDate,
    renewal_date: d.renewalDate, monthly_value: d.monthlyValue, total_value: d.totalValue,
  };
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("contracts").update(row).eq("id", id);
    if (error) return { error: dbErrorMessage(error, "Não foi possível salvar o contrato."), fieldErrors: error.code === "23505" ? { number: "Número já usado" } : undefined, values: formValues(fd) };
    revalidatePath(`/contracts/${id}`);
    revalidatePath("/contracts");
    revalidatePath(`/companies/${d.companyId}`);
    return { ok: true, message: "Contrato atualizado." };
  }
  const { data, error } = await supabase.from("contracts").insert(row).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error, "Não foi possível criar o contrato."), fieldErrors: error?.code === "23505" ? { number: "Número já usado" } : undefined, values: formValues(fd) };
  revalidatePath("/contracts");
  revalidatePath(`/companies/${d.companyId}`);
  redirect(`/contracts/${data.id}?novo=1`);
}
