import { Trophy } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatCurrency, formatInteger, formatPercent } from "@/lib/formatting";
import type { RankingRow } from "@/modules/reporting/dashboard";

export function RankingTable({ rows }: { rows: RankingRow[] }) {
  if (rows.length === 0) {
    return <EmptyState icon={Trophy} title="Sem vendas, leads ou metas no período" description="O ranking aparece quando houver vendas registradas, leads atribuídos ou metas individuais." />;
  }
  return (
    <Table className="min-w-[760px]">
      <THead>
        <TR className="hover:bg-transparent">
          <TH className="w-10">#</TH><TH>Colaborador</TH><TH className="text-right">Vendas</TH><TH className="text-right">Valor vendido</TH>
          <TH className="text-right">Leads</TH><TH className="text-right">Conversão</TH><TH className="text-right">Meta</TH><TH className="w-44">% da meta</TH>
        </TR>
      </THead>
      <TBody>
        {rows.map((r, i) => {
          const conv = r.leads_handled ? (r.leads_converted / r.leads_handled) * 100 : null;
          const pct = r.goal_target ? (r.sales_amount / r.goal_target) * 100 : null;
          return (
            <TR key={r.profile_id}>
              <TD className="font-semibold text-brand-graphite">{i + 1}</TD>
              <TD><span className="flex items-center gap-2.5 whitespace-nowrap"><Avatar name={r.full_name} src={r.avatar_url} size={32} /><span className="font-medium">{r.full_name}</span></span></TD>
              <TD className="text-right tabular-nums">{formatInteger(r.sales_count)}</TD>
              <TD className="text-right font-semibold tabular-nums">{formatCurrency(r.sales_amount)}</TD>
              <TD className="text-right tabular-nums">{formatInteger(r.leads_handled)}</TD>
              <TD className="text-right tabular-nums">{formatPercent(conv)}</TD>
              <TD className="text-right tabular-nums">{r.goal_target ? formatCurrency(r.goal_target) : "—"}</TD>
              <TD>{pct == null ? <span className="text-muted-foreground">sem meta</span> : (
                <span className="flex min-w-36 items-center gap-2"><Progress tone="solid" value={pct} label={`Meta de ${r.full_name}`} className="flex-1" /><span className="w-12 text-right text-xs font-semibold tabular-nums">{formatPercent(pct)}</span></span>
              )}</TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}
