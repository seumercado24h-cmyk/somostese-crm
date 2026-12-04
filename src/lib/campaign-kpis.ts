export type MetricTotals = { impressions: number; clicks: number; spend: number; leads: number; conversions: number; revenue: number };

export function sumMetrics(rows: Partial<Record<keyof MetricTotals, number | string | null>>[]): MetricTotals {
  const t: MetricTotals = { impressions: 0, clicks: 0, spend: 0, leads: 0, conversions: 0, revenue: 0 };
  for (const r of rows) for (const k of Object.keys(t) as (keyof MetricTotals)[]) t[k] += Number(r[k] ?? 0);
  return t;
}

/** Indicadores derivados; null quando não há base (evita divisão por zero e números enganosos). */
export function kpis(t: MetricTotals) {
  const div = (a: number, b: number) => (b > 0 ? a / b : null);
  return {
    ctr: div(t.clicks * 100, t.impressions),
    cpc: div(t.spend, t.clicks),
    cpl: div(t.spend, t.leads),
    cpa: div(t.spend, t.conversions),
    roas: div(t.revenue, t.spend),
  };
}
