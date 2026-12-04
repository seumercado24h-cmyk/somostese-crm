import { Target, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate, formatInteger } from "@/lib/formatting";
import { toISODate } from "@/lib/dates/period";
import { deleteGoal } from "@/modules/settings/actions";
import { GoalForm } from "./goal-form";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";

export const metadata = { title: "Metas" };

export default async function GoalsPage() {
  const s = await requirePermission("goals.read");
  const supabase = await createClient();
  const [{ data: goals, error }, { data: members }] = await Promise.all([
    supabase.from("goals").select("id, metric, period_start, period_end, target_value, profile:profiles!goals_profile_id_fkey(full_name)").order("period_start", { ascending: false }).limit(100),
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
  ]);
  if (error) throw new Error(error.message);
  const now = new Date();
  const defaults = { start: toISODate(new Date(now.getFullYear(), now.getMonth(), 1)), end: toISODate(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };

  return (
    <div className="grid gap-6">
      {s.permissions.has("goals.create") && (
        <Card>
          <CardHeader><CardTitle>Nova meta</CardTitle><CardDescription>A meta da equipe alimenta o painel de metas do Dashboard; metas individuais alimentam o ranking.</CardDescription></CardHeader>
          <CardContent><GoalForm members={members ?? []} defaults={defaults} /></CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle>Metas cadastradas</CardTitle></CardHeader>
        <CardContent>
          {!goals?.length ? <EmptyState icon={Target} title="Nenhuma meta cadastrada" /> : (
            <Table>
              <THead><TR className="hover:bg-transparent"><TH>Responsável</TH><TH>Indicador</TH><TH>Período</TH><TH className="text-right">Meta</TH><TH className="w-12"><span className="sr-only">Ações</span></TH></TR></THead>
              <TBody>
                {goals.map((g) => {
                  const p = g.profile as unknown as { full_name: string } | null;
                  return (
                    <TR key={g.id}>
                      <TD className="font-medium">{p?.full_name ?? "Equipe"}</TD>
                      <TD>{g.metric === "receita" ? "Receita" : "Vendas"}</TD>
                      <TD>{formatDate(g.period_start)} a {formatDate(g.period_end)}</TD>
                      <TD className="text-right font-semibold tabular-nums">{g.metric === "receita" ? formatCurrency(Number(g.target_value)) : formatInteger(Number(g.target_value))}</TD>
                      <TD>
                        {s.permissions.has("goals.delete") && (
                          <form action={deleteGoal}>
                            <input type="hidden" name="id" value={g.id} />
                            <ConfirmSubmit ariaLabel="Excluir meta" title="Excluir meta?" description="A meta deixará de aparecer no Dashboard e no ranking. Esta ação fica registrada na auditoria.">
                              <Trash2 className="size-4" aria-hidden />
                            </ConfirmSubmit>
                          </form>
                        )}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
