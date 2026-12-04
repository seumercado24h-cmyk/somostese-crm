const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brlCompact = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 });
const int = new Intl.NumberFormat("pt-BR");
const pct = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export const formatCurrency = (v: number | null | undefined) => brl.format(Number(v ?? 0));
export const formatCurrencyCompact = (v: number | null | undefined) => brlCompact.format(Number(v ?? 0));
export const formatInteger = (v: number | null | undefined) => int.format(Number(v ?? 0));
export const formatPercent = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "—" : `${pct.format(v)}%`);

export function formatDate(d: string | Date) {
  const date = typeof d === "string" ? new Date(d.length === 10 ? `${d}T12:00:00` : d) : d;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

/** Variação percentual entre períodos; null quando não há base de comparação. */
export function percentChange(current: number, previous: number | null | undefined): number | null {
  if (previous == null) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}
