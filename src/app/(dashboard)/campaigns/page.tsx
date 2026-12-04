import Link from "next/link";
import { Megaphone, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ListFilters, Pager, buildHref, pageFrom, str } from "@/components/data/list-filters";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { CAMPAIGN_PLATFORMS, CAMPAIGN_STATUS, CAMPAIGN_STATUS_VARIANT } from "@/lib/validation/operations";
import { formatCurrency, formatDate, formatInteger } from "@/lib/formatting";
import { kpis, sumMetrics } from "@/lib/campaign-kpis";
import { companyName, ilikeTerm, loadCompanyOptions } from "@/modules/commercial/queries";

export const metadata = { title: "Campanhas" };
const PAGE = 30;

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("campaigns.read");
  const sp = await searchParams;
  const q = str(sp.q);
  const status = str(sp.status);
  const platform = str(sp.platform);
  const company = str(sp.company);
  const page = pageFrom(sp.page);
  const supabase = await createClient();
  let query = supabase
    .from("campaigns")
    .select("id, name, platform, status, budget, start_date, end_date, company:companies(legal_name, trade_name)", { count: "exact" })
    .order("status")
    .order("start_date", { ascending: false, nullsFirst: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (status) query = query.eq("status", status);
  if (platform) query = query.eq("platform", platform);
  if (company) query = query.eq("company_id", company);
  if (q) query = query.ilike("name", ilikeTerm(q));
  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  const ids = (data ?? []).map((c) => c.id);
  const [{ data: metrics }, companies] = await Promise.all([
    ids.length ? supabase.from("campaign_metrics").select("campaign_id, impressions, clicks, spend, leads, conversions, revenue").in("campaign_id", ids) : Promise.resolve({ data: [] as { campaign_id: string }[] }),
    loadCompanyOptions(),
  ]);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Campanhas" description="Campanhas por cliente e plataforma, com investimento e resultado lançados dia a dia."
        actions={s.permissions.has("campaigns.create") ? <Button asChild><Link href="/campaigns/new"><Plus aria-hidden />Nova campanha</Link></Button> : undefined} />
      {sp.excluida && <Alert type="success">Campanha excluída.</Alert>}
      <ListFilters action="/campaigns" q={q} placeholder="Buscar campanha" clearHref="/campaigns"
        selects={[
          { name: "status", label: "Status", value: status, options: Object.entries(CAMPAIGN_STATUS).map(([value, label]) => ({ value, label })) },
          { name: "platform", label: "Plataforma", value: platform, options: Object.entries(CAMPAIGN_PLATFORMS).map(([value, label]) => ({ value, label })) },
          { name: "company", label: "Cliente", value: company, options: companies.map((c) => ({ value: c.id, label: c.name })) },
        ]} />
      <Card>
        <CardContent className="p-0 sm:p-2">
          {!data?.length ? <EmptyState icon={Megaphone} title="Nenhuma campanha" description="Cadastre as campanhas que a TESE gerencia para acompanhar investimento, leads e retorno." /> : (
            <Table className="min-w-[820px]">
              <THead><TR><TH>Campanha</TH><TH>Plataforma</TH><TH>Período</TH><TH className="text-right">Investido</TH><TH className="text-right">Leads</TH><TH className="text-right">Custo por lead</TH><TH>Status</TH></TR></THead>
              <TBody>
                {data.map((c) => {
                  const t = sumMetrics((metrics ?? []).filter((m) => m.campaign_id === c.id) as never[]);
                  const k = kpis(t);
                  const budget = Number(c.budget ?? 0);
                  return (
                    <TR key={c.id}>
                      <TD><Link href={`/campaigns/${c.id}`} className="font-semibold hover:text-primary hover:underline">{c.name}</Link><p className="text-xs text-muted-foreground">{companyName(c.company as unknown as { legal_name: string; trade_name: string | null })}</p></TD>
                      <TD>{CAMPAIGN_PLATFORMS[c.platform as keyof typeof CAMPAIGN_PLATFORMS]}</TD>
                      <TD className="whitespace-nowrap text-sm">{c.start_date ? formatDate(c.start_date) : "—"}{c.end_date ? ` a ${formatDate(c.end_date)}` : ""}</TD>
                      <TD className="text-right tabular-nums">{formatCurrency(t.spend)}{budget > 0 && <p className={t.spend > budget ? "text-xs font-semibold text-destructive" : "text-xs text-muted-foreground"}>de {formatCurrency(budget)}</p>}</TD>
                      <TD className="text-right tabular-nums">{formatInteger(t.leads)}</TD>
                      <TD className="text-right tabular-nums">{k.cpl == null ? "—" : formatCurrency(k.cpl)}</TD>
                      <TD><Badge variant={CAMPAIGN_STATUS_VARIANT[c.status as keyof typeof CAMPAIGN_STATUS_VARIANT]}>{CAMPAIGN_STATUS[c.status as keyof typeof CAMPAIGN_STATUS]}</Badge></TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Pager page={page} pageSize={PAGE} total={count ?? 0} hrefFor={(n) => buildHref("/campaigns", { q, status, platform, company, page: n })} />
    </div>
  );
}
