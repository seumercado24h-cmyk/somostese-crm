import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { HEALTH } from "@/lib/validation/cs";
import { cn } from "@/lib/utils";

export function HealthBadge({ status, score, previous }: { status: keyof typeof HEALTH | null; score: number | null; previous?: number | null }) {
  if (!status || score == null) return <Badge variant="outline">Sem cálculo</Badge>;
  const diff = previous == null ? 0 : score - previous;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Badge variant={HEALTH[status].variant}>{HEALTH[status].label}</Badge>
      <span className="font-semibold tabular-nums">{score}</span>
      {diff !== 0 && (
        <span className={cn("inline-flex items-center text-xs tabular-nums", diff > 0 ? "text-success" : "text-destructive")} title={`Antes: ${previous}`}>
          {diff > 0 ? <ArrowUpRight className="size-3" aria-hidden /> : <ArrowDownRight className="size-3" aria-hidden />}{diff > 0 ? `+${diff}` : diff}
        </span>
      )}
    </span>
  );
}
