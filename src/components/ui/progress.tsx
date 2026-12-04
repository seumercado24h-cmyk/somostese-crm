import { cn } from "@/lib/utils";
export function Progress({ value, className, label, tone = "gradient" }: { value: number; className?: string; label: string; tone?: "gradient" | "light" | "solid" }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}
      className={cn("h-2 w-full overflow-hidden rounded-full", tone === "light" ? "bg-white/25" : "bg-muted", className)}>
      <div className={cn("h-full rounded-full", tone === "light" ? "bg-brand-white" : tone === "solid" ? "bg-primary" : "bg-brand-gradient")} style={{ width: `${v}%` }} />
    </div>
  );
}
