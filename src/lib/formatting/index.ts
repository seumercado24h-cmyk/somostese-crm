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
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: TZ }).format(date);
}

/** Fuso da operação da TESE (Fortaleza, UTC-3). */
export const TZ = "America/Fortaleza";

export function formatDateTime(d: string | Date) {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(typeof d === "string" ? new Date(d) : d);
}

/** Data de hoje (AAAA-MM-DD) no fuso da operação. */
export function todayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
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

/** Data (AAAA-MM-DD) daqui a N dias no fuso da operação. */
export function addDaysIso(days: number) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(Date.now() + days * 864e5));
}

/** Agora em milissegundos (fora do render puro, para cálculos de idade). */
export function nowMs() {
  return Date.now();
}
