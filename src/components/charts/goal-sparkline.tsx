"use client";
import { Area, AreaChart, ResponsiveContainer, YAxis } from "recharts";

export function GoalSparkline({ data, target }: { data: { date: string; cumulative: number }[]; target: number }) {
  return (
    <div className="h-20 w-full" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
          <YAxis hide domain={[0, Math.max(target, ...data.map((d) => d.cumulative))]} />
          <Area type="monotone" dataKey="cumulative" stroke="var(--brand-white)" strokeWidth={2} fill="var(--brand-white)" fillOpacity={0.18} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
