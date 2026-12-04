import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatPercent } from "@/lib/formatting";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  value: string;
  icon: LucideIcon;
  change?: number | null;
  /** true quando aumento é ruim (ex.: churn, tickets). */
  inverse?: boolean;
  hint?: string;
  href?: string;
  highlight?: boolean;
};

export function KpiCard({ label, value, icon: Icon, change, inverse, hint, href, highlight }: Props) {
  const hasChange = change !== undefined;
  const good = change == null || change === 0 ? null : inverse ? change < 0 : change > 0;
  const Arrow = change == null || change === 0 ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;

  return (
    <Card className={cn("relative flex flex-col gap-3 p-5", highlight && "border-transparent bg-brand-gradient text-brand-white")}>
      <div className="flex items-start justify-between gap-3">
        <p className={cn("text-sm font-medium", highlight ? "text-xl font-semibold text-brand-white" : "text-muted-foreground")}>{label}</p>
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", highlight ? "bg-white/20" : "bg-brand-cream")}>
          <Icon className={cn("size-5", highlight ? "text-brand-white" : "text-brand-orange")} strokeWidth={1.8} aria-hidden />
        </span>
      </div>
      <p className={cn("text-[28px] font-bold leading-none tracking-tight sm:text-[32px]")}>{value}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 text-xs">
        {hasChange ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-1 font-semibold",
              highlight ? "bg-brand-black/85 text-brand-white" :
              good === null ? "bg-muted text-brand-graphite" : good ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
            )}
          >
            <Arrow className="size-3.5" aria-hidden />
            {change == null ? "sem histórico" : formatPercent(Math.abs(change))}
            {change != null && <span className="sr-only">{change > 0 ? "de aumento" : change < 0 ? "de redução" : "sem variação"}</span>}
            <span className={cn("font-normal", highlight ? "text-brand-white/90" : "text-brand-graphite")}>vs. anterior</span>
          </span>
        ) : (
          <span className={cn(highlight ? "font-semibold text-brand-white" : "text-brand-graphite")}>{hint ?? "situação atual"}</span>
        )}
        {href && (
          <Link href={href} className={cn("inline-flex items-center gap-1 font-semibold hover:underline", highlight ? "rounded-full bg-brand-black/85 px-2 py-1 text-brand-white" : "text-link")}>
            Detalhes <ArrowRight className="size-3.5" aria-hidden />
            <span className="sr-only">de {label}</span>
          </Link>
        )}
      </div>
    </Card>
  );
}
