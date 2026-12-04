"use client";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = Record<string, string | number>;
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

/** Gráfico simples de uma série (barras ou linha) para a central de relatórios. */
export function ReportChart({ data, dataKey, name, kind = "bar", money = false }: { data: Point[]; dataKey: string; name: string; kind?: "bar" | "line"; money?: boolean }) {
  const fmt = (v: number) => (money ? brl.format(v) : v.toLocaleString("pt-BR"));
  const axis = { tickLine: false, axisLine: false, tick: { fill: "var(--brand-graphite)", fontSize: 12 } } as const;
  const tooltip = (
    <Tooltip formatter={(v) => [fmt(Number(v)), name]} contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", boxShadow: "var(--shadow-card)", fontSize: 13 }} labelStyle={{ fontWeight: 600 }} />
  );
  return (
    <div className="h-56 w-full" role="img" aria-label={`Gráfico: ${name}`}>
      <ResponsiveContainer width="100%" height="100%">
        {kind === "bar" ? (
          <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="label" {...axis} minTickGap={12} />
            <YAxis {...axis} width={56} allowDecimals={false} tickFormatter={(v) => (money ? compact.format(v) : String(v))} />
            {tooltip}
            <Bar dataKey={dataKey} name={name} fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
          </BarChart>
        ) : (
          <LineChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="label" {...axis} minTickGap={12} />
            <YAxis {...axis} width={56} tickFormatter={(v) => (money ? compact.format(v) : String(v))} />
            {tooltip}
            <Line type="monotone" dataKey={dataKey} name={name} stroke="var(--chart-2)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
