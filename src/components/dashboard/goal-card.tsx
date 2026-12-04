import Link from "next/link";
import { Target } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { GoalSparkline } from "@/components/charts/goal-sparkline";
import { formatCurrency, formatDate, formatInteger, formatPercent } from "@/lib/formatting";
import type { GoalData } from "@/modules/reporting/dashboard";

export function GoalCard({ goal, canManage }: { goal: GoalData; canManage: boolean }) {
  if (!goal) {
    return (
      <Card className="flex h-full flex-col p-5">
        <h2 className="text-lg font-semibold">Meta da equipe</h2>
        <EmptyState icon={Target} title="Nenhuma meta de receita para este período"
          description="Cadastre a meta mensal da equipe para acompanhar o percentual alcançado e o valor restante."
          action={canManage ? <Link href="/settings/goals" className="text-sm font-semibold text-link hover:underline">Cadastrar meta</Link> : undefined}
          className="flex-1" />
      </Card>
    );
  }
  const pct = (goal.achieved / goal.target) * 100;
  return (
    <Card className="flex h-full flex-col gap-4 border-transparent bg-brand-black p-6 text-brand-cream">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-semibold">Meta da equipe</h2>
          <p className="text-sm text-brand-cream/80">{formatDate(goal.period_start)} a {formatDate(goal.period_end)}</p>
        </div>
        <span className="text-[32px] font-bold leading-none text-brand-orange">{formatPercent(pct)}</span>
      </div>
      <div>
        <p className="text-[28px] font-bold leading-tight">{formatCurrency(goal.achieved)}</p>
        <p className="text-sm text-brand-cream/80">de {formatCurrency(goal.target)}</p>
      </div>
      <Progress value={pct} label="Percentual da meta alcançado" />
      <dl className="grid grid-cols-3 gap-3 text-sm">
        <div><dt className="text-brand-cream/75">Restante</dt><dd className="font-semibold">{formatCurrency(goal.remaining)}</dd></div>
        <div><dt className="text-brand-cream/75">Vendas necessárias</dt><dd className="font-semibold">{goal.sales_needed == null ? "—" : formatInteger(goal.sales_needed)}</dd></div>
        <div><dt className="text-brand-cream/75">Participantes</dt><dd className="font-semibold">{formatInteger(goal.participants)}</dd></div>
      </dl>
      {goal.series.length > 1 && <GoalSparkline data={goal.series} target={goal.target} />}
    </Card>
  );
}
