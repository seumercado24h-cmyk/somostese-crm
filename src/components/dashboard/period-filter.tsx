"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { GRANULARITIES, GRANULARITY_LABELS, PRESETS, PRESET_LABELS, type Period } from "@/lib/dates/period";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function PeriodFilter({ period }: { period: Period }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [from, setFrom] = useState(period.from);
  const [to, setTo] = useState(period.to);
  const [error, setError] = useState<string | null>(null);

  const push = (changes: Record<string, string | null>) => {
    const sp = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(changes)) {
      if (v == null) sp.delete(k);
      else sp.set(k, v);
    }
    start(() => router.push(`${window.location.pathname}?${sp.toString()}`, { scroll: false }));
  };

  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-3 shadow-[var(--shadow-card)] lg:flex-row lg:items-center lg:justify-between">
      <div role="group" aria-label="Período" className="-mx-1 flex gap-1 overflow-x-auto px-1">
        {PRESETS.map((p) => (
          <button key={p} type="button" aria-pressed={period.preset === p}
            onClick={() => p === "custom" ? push({ periodo: "custom", de: from, ate: to }) : push({ periodo: p, de: null, ate: null, agrupar: null })}
            className={cn("shrink-0 rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
              period.preset === p ? "bg-brand-black text-brand-cream" : "text-brand-graphite hover:bg-muted")}>
            {PRESET_LABELS[p]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        {period.preset === "custom" && (
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
            e.preventDefault();
            if (!from || !to || from > to) { setError("A data inicial deve ser anterior à final."); return; }
            setError(null); push({ periodo: "custom", de: from, ate: to });
          }}>
            <label className="text-xs font-medium">De<Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-9 w-40 text-sm" /></label>
            <label className="text-xs font-medium">Até<Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="mt-1 h-9 w-40 text-sm" /></label>
            <Button type="submit" size="sm" variant="secondary">Aplicar</Button>
            {error && <p role="alert" className="w-full text-xs font-medium text-destructive">● {error}</p>}
          </form>
        )}
        <label className="flex items-center gap-2 text-sm font-medium">
          Agrupar por
          <NativeSelect value={period.granularity} onChange={(e) => push({ agrupar: e.target.value })} className="h-9 w-32 text-sm">
            {GRANULARITIES.map((g) => <option key={g} value={g}>{GRANULARITY_LABELS[g]}</option>)}
          </NativeSelect>
        </label>
        {pending && <Loader2 className="size-4 animate-spin text-brand-graphite" aria-label="Atualizando" />}
      </div>
    </div>
  );
}
