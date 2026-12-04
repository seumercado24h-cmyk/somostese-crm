import type { Metadata } from "next";
import {
  AlertTriangle, BadgeCheck, BarChart3, CircleDollarSign, Clock4, Repeat, ShoppingBag, Ticket, TrendingDown,
  UserCheck, UserPlus, Users,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { PeriodFilter } from "@/components/dashboard/period-filter";
import { RankingTable } from "@/components/dashboard/ranking-table";
import { OperationalPanel } from "@/components/dashboard/operational-panel";
import { GoalCard } from "@/components/dashboard/goal-card";
import { PerformanceChart } from "@/components/charts/performance-chart";
import { requirePermission } from "@/lib/services/session";
import { resolvePeriod, GRANULARITY_LABELS } from "@/lib/dates/period";
import { formatCurrency, formatDate, formatInteger, formatPercent, percentChange } from "@/lib/formatting";
import { loadDashboard } from "@/modules/reporting/dashboard";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requirePermission("dashboard.read");
  const period = resolvePeriod(await searchParams);
  const { summary, series, ranking, operational, goal } = await loadDashboard(period);
  const { cur, prev, snapshot } = summary;
  const can = (p: string) => session.permissions.has(p);
  const link = (href: string, perm: string) => (can(perm) ? href : undefined);

  const conv = cur.leads_received ? (cur.leads_converted / cur.leads_received) * 100 : null;
  const convPrev = prev.leads_received ? (prev.leads_converted / prev.leads_received) * 100 : null;
  const churn = cur.clients_at_start ? (cur.churned / cur.clients_at_start) * 100 : null;
  const churnPrev = prev.clients_at_start ? (prev.churned / prev.clients_at_start) * 100 : null;
  const pointDiff = (a: number | null, b: number | null) => (a == null || b == null ? null : percentChange(a, b));
  const hasSeries = series.some((s) => s.leads || s.negotiations || s.won || s.lost);
  const firstName = session.profile.full_name.split(" ")[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <p className="text-lg font-semibold">Olá, {firstName}.</p>
        <p className="text-sm text-muted-foreground">
          Período: {formatDate(summary.period.from)} a {formatDate(summary.period.to)} · comparado a {formatDate(summary.period.prev_from)} a {formatDate(summary.period.prev_to)}
        </p>
      </div>

      <PeriodFilter period={period} />

      <section aria-labelledby="kpis-title">
        <h2 id="kpis-title" className="sr-only">Indicadores principais</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard highlight label="Receita total" value={formatCurrency(cur.revenue)} icon={CircleDollarSign} change={percentChange(cur.revenue, prev.revenue)} href={link("/sales", "sales.read")} />
          <KpiCard label="Receita recorrente (MRR)" value={formatCurrency(cur.mrr)} icon={Repeat} change={percentChange(cur.mrr, prev.mrr)} href={link("/finance", "finance.read")} />
          <KpiCard label="Vendas realizadas" value={formatInteger(cur.sales_count)} icon={ShoppingBag} change={percentChange(cur.sales_count, prev.sales_count)} href={link("/sales", "sales.read")} />
          <KpiCard label="Taxa de conversão" value={formatPercent(conv)} icon={BarChart3} change={pointDiff(conv, convPrev)} href={link("/opportunities", "opportunities.read")} />
          <KpiCard label="Total de clientes" value={formatInteger(cur.total_clients)} icon={Users} change={percentChange(cur.total_clients, prev.total_clients)} href={link("/clients", "companies.read")} />
          <KpiCard label="Novos clientes" value={formatInteger(cur.new_clients)} icon={BadgeCheck} change={percentChange(cur.new_clients, prev.new_clients)} href={link("/clients", "companies.read")} />
          <KpiCard label="Leads recebidos" value={formatInteger(cur.leads_received)} icon={UserPlus} change={percentChange(cur.leads_received, prev.leads_received)} href={link("/leads", "leads.read")} />
          <KpiCard label="Leads convertidos" value={formatInteger(cur.leads_converted)} icon={UserCheck} change={percentChange(cur.leads_converted, prev.leads_converted)} href={link("/leads", "leads.read")} />
          <KpiCard label="Tickets abertos" value={formatInteger(snapshot.tickets_open)} icon={Ticket} hint="situação atual" href={link("/tickets", "tickets.read")} />
          <KpiCard label="Tickets pendentes" value={formatInteger(snapshot.tickets_pending)} icon={Clock4} hint="aguardando cliente ou terceiro" href={link("/tickets", "tickets.read")} />
          <KpiCard label="Clientes em risco" value={formatInteger(snapshot.clients_at_risk)} icon={AlertTriangle} hint="Health Score vermelho" href={link("/customer-success", "customer_success.read")} />
          <KpiCard label="Taxa de cancelamento (churn)" value={formatPercent(churn)} icon={TrendingDown} inverse change={pointDiff(churn, churnPrev)} href={link("/reports", "reports.read")} />
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Desempenho comercial</CardTitle>
            <CardDescription>Leads, negociações iniciadas, vendas concluídas e perdidas · agrupado por {GRANULARITY_LABELS[period.granularity].toLowerCase()}</CardDescription>
          </CardHeader>
          <CardContent>
            {hasSeries ? <PerformanceChart data={series} granularity={period.granularity} /> : (
              <EmptyState icon={BarChart3} title="Sem movimentação comercial no período" description="O gráfico é preenchido a partir dos leads e negociações registrados no CRM." className="h-72" />
            )}
          </CardContent>
        </Card>
        <GoalCard goal={goal} canManage={can("goals.create")} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Ranking da equipe</CardTitle>
            <CardDescription>Vendas, valor vendido, leads atendidos, conversão e metas individuais no período</CardDescription>
          </CardHeader>
          <CardContent><RankingTable rows={ranking} /></CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Gestão operacional</CardTitle>
            <CardDescription>Situação atual</CardDescription>
          </CardHeader>
          <CardContent><OperationalPanel data={operational} /></CardContent>
        </Card>
      </div>
    </div>
  );
}
