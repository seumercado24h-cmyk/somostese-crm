import Link from "next/link";
import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { CAMPAIGN_PLATFORMS, CAMPAIGN_STATUS, CAMPAIGN_STATUS_VARIANT } from "@/lib/validation/operations";
import { formatCurrency, formatDate, formatInteger, formatPercent, todayIso } from "@/lib/formatting";
import { kpis, sumMetrics } from "@/lib/campaign-kpis";
import { companyName, loadCompanyOptions } from "@/modules/commercial/queries";
import { loadProjectOptions } from "@/modules/operations/queries";
import { deleteCampaign, deleteMetric } from "@/modules/operations/campaigns";
import { CampaignForm } from "../campaign-form";
import { MetricForm } from "./metric-form";

export const metadata = { title: "Campanha" };

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <Card><CardHeader className="p-4"><CardDescription>{label}</CardDescription><CardTitle className="text-xl tabular-nums">{value}</CardTitle>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</CardHeader></Card>;
}

export default async function CampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("campaigns.read");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: c } = await supabase.from("campaigns").select("*, company:companies(id, legal_name, trade_name), project:projects(id, name)").eq("id", id).maybeSingle();
  if (!c) notFound();
  const { data: metrics } = await supabase.from("campaign_metrics").select("id, metric_date, impressions, clicks, spend, leads, conversions, revenue, source").eq("campaign_id", id).order("metric_date", { ascending: false });
  const canEdit = s.permissions.has("campaigns.update");
  const [companies, projects] = canEdit ? await Promise.all([loadCompanyOptions(), loadProjectOptions(false)]) : [[], []];
  const company = c.company as unknown as { id: string; legal_name: string; trade_name: string | null };
  const project = c.project as unknown as { id: string; name: string } | null;
  const t = sumMetrics(metrics ?? []);
  const k = kpis(t);
  const budget = Number(c.budget ?? 0);
  const money = (v: number | null) => (v == null ? "—" : formatCurrency(v));

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      {sp.novo && <Alert type="success">Campanha criada. Lance os números conforme a campanha rodar.</Alert>}
      {sp.erro === "excluir" && <Alert type="error">Não foi possível excluir a campanha.</Alert>}
      <div>
        <p className="text-sm"><Link href="/campaigns" className="text-muted-foreground hover:underline">Campanhas</Link></p>
        <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold">{c.name}
          <Badge variant={CAMPAIGN_STATUS_VARIANT[c.status as keyof typeof CAMPAIGN_STATUS_VARIANT]}>{CAMPAIGN_STATUS[c.status as keyof typeof CAMPAIGN_STATUS]}</Badge></h2>
        <p className="text-sm text-muted-foreground">
          <Link className="font-medium text-foreground hover:underline" href={`/companies/${company.id}`}>{companyName(company)}</Link>
          {" · "}{CAMPAIGN_PLATFORMS[c.platform as keyof typeof CAMPAIGN_PLATFORMS]}
          {c.objective && <> · {c.objective}</>}
          {project && <> · <Link className="hover:underline" href={`/projects/${project.id}`}>{project.name}</Link></>}
          {c.start_date && <> · {formatDate(c.start_date)}{c.end_date ? ` a ${formatDate(c.end_date)}` : ""}</>}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Card className="col-span-2 sm:col-span-3 lg:col-span-1"><CardHeader className="p-4"><CardDescription>Investido</CardDescription><CardTitle className="text-xl tabular-nums">{formatCurrency(t.spend)}</CardTitle>
          {budget > 0 && <><Progress className="mt-2" value={(t.spend / budget) * 100} label="Uso da verba" tone="solid" /><p className={t.spend > budget ? "mt-1 text-xs font-semibold text-destructive" : "mt-1 text-xs text-muted-foreground"}>{formatPercent((t.spend / budget) * 100)} de {formatCurrency(budget)}</p></>}
        </CardHeader></Card>
        <Kpi label="Impressões" value={formatInteger(t.impressions)} />
        <Kpi label="Cliques" value={formatInteger(t.clicks)} hint={`CTR ${formatPercent(k.ctr)} · CPC ${money(k.cpc)}`} />
        <Kpi label="Leads" value={formatInteger(t.leads)} hint={`Custo por lead ${money(k.cpl)}`} />
        <Kpi label="Retorno (ROAS)" value={k.roas == null ? "—" : `${k.roas.toFixed(2).replace(".", ",")}x`} hint={`${formatInteger(t.conversions)} conversões · ${formatCurrency(t.revenue)}`} />
      </div>

      <Card>
        <CardHeader><CardTitle>Resultados por dia</CardTitle><CardDescription>Lance os números do gerenciador de anúncios. Lançar o mesmo dia de novo substitui os números.</CardDescription></CardHeader>
        <CardContent className="grid gap-4">
          {canEdit && <MetricForm campaignId={c.id} today={todayIso()} />}
          {!metrics?.length ? <p className="text-sm text-muted-foreground">Nenhum número lançado ainda.</p> : (
            <Table className="min-w-[720px]">
              <THead><TR><TH>Dia</TH><TH className="text-right">Impressões</TH><TH className="text-right">Cliques</TH><TH className="text-right">Investido</TH><TH className="text-right">Leads</TH><TH className="text-right">Conversões</TH><TH className="text-right">Receita</TH>{canEdit && <TH><span className="sr-only">Ações</span></TH>}</TR></THead>
              <TBody>
                {metrics.map((m) => (
                  <TR key={m.id}>
                    <TD>{formatDate(m.metric_date)}</TD>
                    <TD className="text-right tabular-nums">{formatInteger(m.impressions)}</TD>
                    <TD className="text-right tabular-nums">{formatInteger(m.clicks)}</TD>
                    <TD className="text-right tabular-nums">{formatCurrency(Number(m.spend))}</TD>
                    <TD className="text-right tabular-nums">{formatInteger(m.leads)}</TD>
                    <TD className="text-right tabular-nums">{formatInteger(m.conversions)}</TD>
                    <TD className="text-right tabular-nums">{formatCurrency(Number(m.revenue))}</TD>
                    {canEdit && <TD><form action={deleteMetric}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="campaignId" value={c.id} />
                      <ConfirmSubmit ariaLabel={`Apagar números de ${formatDate(m.metric_date)}`} title="Apagar números do dia?" description={`Os números de ${formatDate(m.metric_date)} serão removidos.`} confirmLabel="Apagar"><Trash2 className="size-4" /></ConfirmSubmit></form></TD>}
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {canEdit && (
        <Card>
          <CardHeader><CardTitle>Editar campanha</CardTitle></CardHeader>
          <CardContent>
            <CampaignForm companies={companies} projects={projects}
              campaign={{ id: c.id, name: c.name, company_id: c.company_id, project_id: c.project_id, platform: c.platform, objective: c.objective, status: c.status, budget: c.budget == null ? null : Number(c.budget), start_date: c.start_date, end_date: c.end_date }} />
          </CardContent>
        </Card>
      )}
      {s.permissions.has("campaigns.delete") && (
        <form action={deleteCampaign}><input type="hidden" name="id" value={c.id} />
          <ConfirmSubmit ariaLabel="Excluir campanha" title="Excluir campanha?" description="A campanha e todos os números lançados serão apagados.">Excluir campanha</ConfirmSubmit>
        </form>
      )}
    </div>
  );
}
