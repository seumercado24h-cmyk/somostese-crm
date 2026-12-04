import Link from "next/link";
import { Download, FileSpreadsheet, Printer } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { PeriodFilter } from "@/components/dashboard/period-filter";
import { ListFilters } from "@/components/data/list-filters";
import { ReportChart } from "@/components/charts/report-chart";
import { requirePermission } from "@/lib/services/session";
import { formatDate, formatPercent, percentChange } from "@/lib/formatting";
import { filterQuery, loadFilterOptions, loadReport, n, parseReportFilters, reportKpis, reportTables } from "@/modules/reports/data";
import { cn } from "@/lib/utils";

export const metadata = { title: "Relatórios" };

// Indicadores em que subir é ruim.
const INVERSE = new Set(["MRR perdido", "Clientes perdidos", "Churn"]);
// Indicadores que são fotografia de agora (não mudam com o período anterior).
const SNAPSHOT = new Set(["MRR atual", "Oportunidades abertas", "Previsão ponderada", "Health Score médio"]);

function label(iso: string, g: string) {
  const d = new Date(`${iso}T12:00:00`);
  if (g === "day" || g === "week") return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  if (g === "month") return d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(". de ", "/");
  if (g === "quarter") return `T${Math.floor(d.getMonth() / 3) + 1}/${String(d.getFullYear()).slice(2)}`;
  return String(d.getFullYear());
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("reports.read");
  const sp = await searchParams;
  const f = parseReportFilters(sp);
  const [{ cur, prev, prevPeriod }, opts] = await Promise.all([loadReport(f), loadFilterOptions()]);
  const kpis = reportKpis(cur);
  const prevK = prev ? reportKpis(prev) : null;
  const tables = reportTables(cur);
  const series = cur.serie.map((x) => ({ label: label(x.inicio, f.period.granularity), receita: n(x.receita_vendas), mrr: n(x.mrr), leads: n(x.leads), vendas: n(x.vendas) }));
  const canExport = s.permissions.has("reports.export");
  const q = filterQuery(f);
  const keep = Object.fromEntries(["periodo", "de", "ate", "agrupar"].map((k) => [k, typeof sp[k] === "string" ? (sp[k] as string) : undefined]));

  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <PageHeader title="Relatórios" description={`De ${formatDate(f.period.from)} a ${formatDate(f.period.to)}, comparado com ${formatDate(prevPeriod.from)} a ${formatDate(prevPeriod.to)}.`}
        actions={canExport ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild><a href={`/reports/export?${q}&formato=xlsx`}><FileSpreadsheet aria-hidden />Excel</a></Button>
            <Button variant="outline" asChild><Link href={`/imprimir/relatorio?${q}`} target="_blank"><Printer aria-hidden />PDF</Link></Button>
          </div>
        ) : undefined} />
      <PeriodFilter period={f.period} />
      <ListFilters action="/reports" placeholder="" clearHref={`/reports?${new URLSearchParams(Object.entries(keep).filter(([, v]) => v) as [string, string][]).toString()}`} hideSearch hidden={keep}
        selects={[
          { name: "colaborador", label: "Colaborador", value: f.owner, options: opts.members },
          { name: "equipe", label: "Equipe", value: f.team, options: opts.teams },
          { name: "servico", label: "Serviço", value: f.service, options: opts.services },
        ]} />

      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {kpis.map(([name, value, raw], i) => {
          const before = prevK?.[i]?.[2];
          const change = SNAPSHOT.has(name) || before == null ? null : percentChange(raw, before);
          const good = change == null || change === 0 ? null : INVERSE.has(name) ? change < 0 : change > 0;
          return (
            <div key={name} className="rounded-[var(--radius-card)] border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">{name}</p>
              <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
              {SNAPSHOT.has(name) ? <p className="text-xs text-muted-foreground">hoje</p> : change != null && (
                <p className={cn("text-xs tabular-nums", good === true && "text-success", good === false && "text-destructive", good === null && "text-muted-foreground")}>
                  {change > 0 ? "+" : ""}{formatPercent(change)} vs. anterior
                </p>
              )}
            </div>
          );
        })}
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card><CardHeader><CardTitle className="text-base">Receita de vendas</CardTitle></CardHeader><CardContent><ReportChart data={series} dataKey="receita" name="Receita de vendas" money /></CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">MRR</CardTitle><CardDescription>Fee mensal ativo no fim de cada período</CardDescription></CardHeader><CardContent><ReportChart data={series} dataKey="mrr" name="MRR" kind="line" money /></CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Leads recebidos</CardTitle></CardHeader><CardContent><ReportChart data={series} dataKey="leads" name="Leads" /></CardContent></Card>
      </div>

      {tables.map((t) => (
        <Card key={t.key} id={t.key}>
          <CardHeader className="flex-row items-center justify-between gap-3">
            <CardTitle className="text-base">{t.title}</CardTitle>
            {canExport && t.rows.length > 0 && <a href={`/reports/export?${q}&formato=csv&tabela=${t.key}`} className="inline-flex items-center gap-1 text-sm font-medium hover:text-primary hover:underline"><Download className="size-4" aria-hidden />CSV</a>}
          </CardHeader>
          <CardContent className="p-0 sm:p-2">
            {!t.rows.length ? <p className="px-6 pb-6 text-sm text-muted-foreground">Sem dados no período com esses filtros.</p> : (
              <Table>
                <THead><TR>{t.columns.map((c, i) => <TH key={c} className={i ? "text-right" : undefined}>{c}</TH>)}</TR></THead>
                <TBody>{t.rows.map((r, i) => <TR key={i}>{r.map((c, j) => <TD key={j} className={cn("text-sm", j ? "text-right tabular-nums" : "font-medium")}>{c}</TD>)}</TR>)}</TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      ))}
      <p className="text-xs text-muted-foreground">Os números seguem as suas permissões: quem não vê todos os registros vê só os próprios. Vendas contam apenas as confirmadas; nada é tratado como pago sem confirmação do financeiro.</p>
    </div>
  );
}
