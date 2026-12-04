import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Period } from "@/lib/dates/period";

export type PeriodMetrics = {
  total_clients: number; new_clients: number; leads_received: number; leads_converted: number;
  sales_count: number; revenue: number; mrr: number; churned: number; clients_at_start: number;
};
export type DashboardSummary = {
  cur: PeriodMetrics; prev: PeriodMetrics;
  snapshot: { tickets_open: number; tickets_pending: number; clients_at_risk: number };
  period: { from: string; to: string; prev_from: string; prev_to: string };
};
export type SeriesPoint = { bucket: string; leads: number; negotiations: number; won: number; lost: number };
export type RankingRow = {
  profile_id: string; full_name: string; avatar_url: string | null; sales_count: number; sales_amount: number;
  leads_handled: number; leads_converted: number; goal_target: number | null;
};
export type Operational = {
  conversations_open: number; conversations_awaiting_reply: number; tasks_overdue: number; onboarding_pending: number;
  critical_requests: number; clients_no_recent_contact: number; due_soon: number;
};
export type GoalData = {
  period_start: string; period_end: string; target: number; achieved: number; remaining: number;
  sales_needed: number | null; participants: number; series: { date: string; cumulative: number }[];
} | null;

class DashboardError extends Error {}

/** Consulta todos os blocos do Dashboard em paralelo. Todos os números vêm do PostgreSQL, sob RLS. */
export async function loadDashboard(period: Period) {
  const supabase = await createClient();
  const [summary, series, ranking, operational, goal] = await Promise.all([
    supabase.rpc("dashboard_summary", { p_from: period.from, p_to: period.to }),
    supabase.rpc("dashboard_timeseries", { p_from: period.from, p_to: period.to, p_bucket: period.granularity }),
    supabase.rpc("dashboard_ranking", { p_from: period.from, p_to: period.to }),
    supabase.rpc("dashboard_operational"),
    supabase.rpc("dashboard_goal", { p_ref: period.to }),
  ]);
  const failed = [summary, series, ranking, operational, goal].find((r) => r.error);
  if (failed?.error) throw new DashboardError(`Falha ao carregar indicadores: ${failed.error.message}`);

  const num = <T extends Record<string, unknown>>(o: T) =>
    Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v])) as T;

  return {
    summary: summary.data as DashboardSummary,
    series: (series.data as SeriesPoint[]).map((r) => num(r)),
    ranking: (ranking.data as RankingRow[]).map((r) => num(r)),
    operational: operational.data as Operational,
    goal: goal.data as GoalData,
  };
}
