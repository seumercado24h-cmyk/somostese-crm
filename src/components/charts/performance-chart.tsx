"use client";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Granularity } from "@/lib/dates/period";

type Point = { bucket: string; leads: number; negotiations: number; won: number; lost: number };

const SERIES = [
  { key: "leads", name: "Leads recebidos", color: "var(--chart-1)", dash: undefined },
  { key: "negotiations", name: "Negociações iniciadas", color: "var(--chart-2)", dash: undefined },
  { key: "won", name: "Vendas concluídas", color: "var(--chart-3)", dash: undefined },
  { key: "lost", name: "Vendas perdidas", color: "var(--chart-4)", dash: "5 4" },
] as const;

function label(bucket: string, g: Granularity) {
  const d = new Date(`${bucket}T12:00:00`);
  if (g === "day" || g === "week") return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  if (g === "month") return d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(". de ", "/");
  if (g === "quarter") return `T${Math.floor(d.getMonth() / 3) + 1}/${String(d.getFullYear()).slice(2)}`;
  return String(d.getFullYear());
}

export function PerformanceChart({ data, granularity }: { data: Point[]; granularity: Granularity }) {
  const rows = data.map((d) => ({ ...d, label: label(d.bucket, granularity) }));
  return (
    <div className="h-72 w-full sm:h-80" role="img" aria-label="Gráfico de evolução de leads, negociações, vendas concluídas e perdidas">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--brand-graphite)", fontSize: 12 }} minTickGap={16} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--brand-graphite)", fontSize: 12 }} width={48} />
          <Tooltip
            contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", boxShadow: "var(--shadow-card)", fontSize: 13 }}
            labelStyle={{ fontWeight: 600, color: "var(--brand-black)" }}
          />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 13, color: "var(--brand-graphite)", paddingTop: 8 }} />
          {SERIES.map((s) => (
            <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={s.key === "leads" ? 3 : 2}
              strokeDasharray={s.dash} dot={false} activeDot={{ r: 5 }} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
