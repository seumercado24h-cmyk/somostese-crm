"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { actionStatusSchema, successActionSchema } from "@/lib/validation/cs";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "@/modules/commercial/shared";

function touch(companyId?: string | null) {
  revalidatePath("/customer-success");
  revalidatePath("/portfolio");
  revalidatePath("/dashboard");
  if (companyId) { revalidatePath(`/customer-success/${companyId}`); revalidatePath(`/companies/${companyId}`); }
}

/** Recalcula o Health Score de um cliente ou de toda a carteira. */
export async function recalculateHealth(fd: FormData): Promise<void> {
  const g = await guard("customer_success.read");
  if (!g.ok) return;
  const company = String(fd.get("companyId") ?? "") || null;
  const supabase = await createClient();
  await supabase.rpc("recalculate_health", { p_company: company ?? undefined });
  touch(company);
}

export async function advanceJourney(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("customer_success.update");
  if (!g.ok) return g.state;
  const companyId = String(fd.get("companyId") ?? "");
  const notes = String(fd.get("notes") ?? "").trim().slice(0, 2000);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("advance_journey", { p_company: companyId, p_notes: notes || undefined });
  if (error) return { error: dbErrorMessage(error, "Não foi possível avançar a jornada.") };
  touch(companyId);
  return { ok: true, message: data ? "Etapa concluída. A próxima já está em andamento." : "Jornada concluída." };
}

export async function startJourney(fd: FormData): Promise<void> {
  const g = await guard("customer_success.create");
  if (!g.ok) return;
  const companyId = String(fd.get("companyId") ?? "");
  const supabase = await createClient();
  const { data: open } = await supabase.from("customer_journeys").select("id").eq("company_id", companyId).eq("status", "em_andamento").maybeSingle();
  if (!open) {
    const due = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
    await supabase.from("customer_journeys").insert({ company_id: companyId, stage: "recorrente", owner_id: g.session.profile.id, due_date: due });
  }
  touch(companyId);
}

export async function saveSuccessAction(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("customer_success.create");
  if (!g.ok) return g.state;
  const parsed = successActionSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const supabase = await createClient();
  const { data: journey } = await supabase.from("customer_journeys").select("id").eq("company_id", d.companyId).eq("status", "em_andamento").maybeSingle();
  // Feedback é um registro do que aconteceu: entra concluído.
  const status = d.type === "feedback" || d.type === "satisfacao" ? "concluida" : "pendente";
  const { error } = await supabase.from("success_actions").insert({
    company_id: d.companyId, journey_id: journey?.id ?? null, type: d.type, title: d.title, description: d.description,
    owner_id: d.ownerId ?? g.session.profile.id, due_date: d.dueDate, satisfaction: d.satisfaction, reason: d.reason, status,
  });
  if (error) return { error: dbErrorMessage(error, "Não foi possível registrar."), values: formValues(fd) };
  // Alerta de risco e feedback negativo mexem na saúde do cliente na hora.
  if (d.type === "risco" || d.type === "feedback" || d.type === "satisfacao") await supabase.rpc("recalculate_health", { p_company: d.companyId });
  touch(d.companyId);
  return { ok: true, message: "Registrado." };
}

export async function setSuccessActionStatus(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("customer_success.update");
  if (!g.ok) return g.state;
  const parsed = actionStatusSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const supabase = await createClient();
  const { data, error } = await supabase.from("success_actions").update({ status: parsed.data.status, outcome: parsed.data.outcome }).eq("id", parsed.data.id).select("company_id, type").maybeSingle();
  if (error || !data) return { error: dbErrorMessage(error, "Não foi possível atualizar.") };
  if (data.type === "risco") await supabase.rpc("recalculate_health", { p_company: data.company_id });
  touch(data.company_id);
  return { ok: true, message: "Atualizado." };
}

export async function toggleStrategic(fd: FormData): Promise<void> {
  const g = await guard("customer_success.update");
  if (!g.ok) return;
  const companyId = String(fd.get("companyId") ?? "");
  const value = String(fd.get("value") ?? "") === "1";
  const supabase = await createClient();
  await supabase.from("companies").update({ is_strategic: value }).eq("id", companyId);
  touch(companyId);
}

/** Gera uma tarefa de contato preventivo para o responsável pelo cliente. */
export async function createPreventiveTask(fd: FormData): Promise<void> {
  const g = await guard("tasks.create");
  if (!g.ok) return;
  const companyId = String(fd.get("companyId") ?? "");
  const supabase = await createClient();
  const { data: c } = await supabase.from("companies").select("legal_name, trade_name, account_owner_id").eq("id", companyId).maybeSingle();
  if (!c) return;
  const due = new Date(Date.now() + 2 * 864e5);
  due.setUTCHours(21, 0, 0, 0); // 18h em Fortaleza
  const assignee = g.session.permissions.has("tasks.read_all") ? c.account_owner_id ?? g.session.profile.id : g.session.profile.id;
  await supabase.from("tasks").insert({
    title: `Contato preventivo com ${c.trade_name || c.legal_name}`, description: "Gerada pelo Customer Success: entender o momento do cliente e registrar no histórico.",
    company_id: companyId, assignee_id: assignee, due_at: due.toISOString(), priority: "alta", status: "pendente",
  });
  await supabase.from("success_actions").insert({ company_id: companyId, type: "preventiva", title: "Contato preventivo agendado como tarefa", owner_id: assignee, due_date: due.toISOString().slice(0, 10), status: "pendente" });
  revalidatePath("/tasks");
  touch(companyId);
}
