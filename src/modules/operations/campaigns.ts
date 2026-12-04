"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { campaignSchema, metricSchema } from "@/lib/validation/operations";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "@/modules/commercial/shared";

export async function saveCampaign(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "campaigns.update" : "campaigns.create");
  if (!g.ok) return g.state;
  const parsed = campaignSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const supabase = await createClient();
  if (d.projectId) {
    const { data: p } = await supabase.from("projects").select("company_id").eq("id", d.projectId).maybeSingle();
    if (!p || p.company_id !== d.companyId) return { fieldErrors: { projectId: "Projeto de outro cliente" }, values: formValues(fd) };
  }
  const row = { name: d.name, company_id: d.companyId, project_id: d.projectId, platform: d.platform, objective: d.objective, status: d.status, budget: d.budget, start_date: d.startDate, end_date: d.endDate };
  if (id) {
    const { error } = await supabase.from("campaigns").update(row).eq("id", id);
    if (error) return { error: dbErrorMessage(error, "Não foi possível salvar a campanha."), values: formValues(fd) };
    revalidatePath(`/campaigns/${id}`);
    revalidatePath("/campaigns");
    return { ok: true, message: "Campanha atualizada." };
  }
  const { data, error } = await supabase.from("campaigns").insert(row).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error, "Não foi possível criar a campanha."), values: formValues(fd) };
  revalidatePath("/campaigns");
  redirect(`/campaigns/${data.id}?novo=1`);
}

/** Lança (ou corrige) os números de um dia. Um registro manual por dia: lançar de novo substitui. */
export async function saveMetric(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("campaigns.update");
  if (!g.ok) return g.state;
  const parsed = metricSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const supabase = await createClient();
  const { data: existing } = await supabase.from("campaign_metrics").select("id").eq("campaign_id", d.campaignId).eq("metric_date", d.metricDate).eq("source", "manual").maybeSingle();
  const row = { campaign_id: d.campaignId, metric_date: d.metricDate, impressions: d.impressions, clicks: d.clicks, spend: d.spend, leads: d.leads, conversions: d.conversions, revenue: d.revenue, source: "manual" };
  const { error } = existing
    ? await supabase.from("campaign_metrics").update(row).eq("id", existing.id)
    : await supabase.from("campaign_metrics").insert(row);
  if (error) return { error: dbErrorMessage(error, "Não foi possível salvar os números."), values: formValues(fd) };
  revalidatePath(`/campaigns/${d.campaignId}`);
  revalidatePath("/campaigns");
  return { ok: true, message: existing ? "Números do dia substituídos." : "Números lançados." };
}

export async function deleteMetric(fd: FormData): Promise<void> {
  const g = await guard("campaigns.update");
  if (!g.ok) return;
  const id = String(fd.get("id") ?? "");
  const campaignId = String(fd.get("campaignId") ?? "");
  const supabase = await createClient();
  await supabase.from("campaign_metrics").delete().eq("id", id);
  revalidatePath(`/campaigns/${campaignId}`);
  revalidatePath("/campaigns");
}

export async function deleteCampaign(fd: FormData): Promise<void> {
  const g = await guard("campaigns.delete");
  if (!g.ok) return;
  const id = String(fd.get("id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.from("campaigns").delete().eq("id", id);
  if (error) redirect(`/campaigns/${id}?erro=excluir`);
  revalidatePath("/campaigns");
  redirect("/campaigns?excluida=1");
}
