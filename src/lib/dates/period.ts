import { z } from "zod";

export const GRANULARITIES = ["day", "week", "month", "quarter", "year"] as const;
export type Granularity = (typeof GRANULARITIES)[number];
export const PRESETS = ["today", "7d", "30d", "month", "quarter", "year", "custom"] as const;
export type Preset = (typeof PRESETS)[number];

export type Period = { preset: Preset; from: string; to: string; granularity: Granularity };

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const pad = (n: number) => String(n).padStart(2, "0");
export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Interpreta os parâmetros de URL do filtro de período, com valores padrão seguros. */
export function resolvePeriod(params: Record<string, string | string[] | undefined>, now = new Date()): Period {
  const get = (k: string) => (Array.isArray(params[k]) ? params[k]![0] : params[k]) as string | undefined;
  const preset = (PRESETS as readonly string[]).includes(get("periodo") ?? "") ? (get("periodo") as Preset) : "month";
  let granularity = (GRANULARITIES as readonly string[]).includes(get("agrupar") ?? "")
    ? (get("agrupar") as Granularity)
    : undefined;

  let from: Date;
  let to: Date = now;
  switch (preset) {
    case "today": from = now; break;
    case "7d": from = addDays(now, -6); break;
    case "30d": from = addDays(now, -29); break;
    case "quarter": from = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1); break;
    case "year": from = new Date(now.getFullYear(), 0, 1); break;
    case "custom": {
      const f = isoDate.safeParse(get("de"));
      const t = isoDate.safeParse(get("ate"));
      if (f.success && t.success && f.data <= t.data) {
        from = new Date(`${f.data}T12:00:00`);
        to = new Date(`${t.data}T12:00:00`);
      } else {
        from = new Date(now.getFullYear(), now.getMonth(), 1);
      }
      break;
    }
    default: from = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  const days = Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;
  if (!granularity) {
    granularity = days <= 31 ? "day" : days <= 120 ? "week" : days <= 730 ? "month" : "quarter";
  }
  // Limita a quantidade de pontos para manter o gráfico legível.
  if (granularity === "day" && days > 120) granularity = "week";
  return { preset, from: toISODate(from), to: toISODate(to), granularity };
}

export const PRESET_LABELS: Record<Preset, string> = {
  today: "Hoje", "7d": "7 dias", "30d": "30 dias", month: "Este mês", quarter: "Trimestre", year: "Ano", custom: "Personalizado",
};
export const GRANULARITY_LABELS: Record<Granularity, string> = {
  day: "Dia", week: "Semana", month: "Mês", quarter: "Trimestre", year: "Ano",
};
