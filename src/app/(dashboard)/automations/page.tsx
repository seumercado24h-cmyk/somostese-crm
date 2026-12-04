import { Workflow } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ListFilters, str } from "@/components/data/list-filters";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { RUN_STATUS, RUN_STATUS_VARIANT } from "@/lib/validation/automations";
import { loadMembers } from "@/modules/commercial/queries";
import { fmtLocal } from "@/modules/operations/queries";
import { daysAgoIso } from "@/lib/time";
import { RuleCard, RunNowButton, type RuleView } from "./rule-card";

export const metadata = { title: "Automações" };

const ENTITY_LINK: Record<string, (id: string) => string> = {
  lead: (id) => `/leads/${id}`, proposta: (id) => `/proposals/${id}`, ticket: (id) => `/tickets/${id}`,
  empresa: (id) => `/customer-success/${id}`, venda: () => `/sales`,
};

function describe(input: Record<string, unknown> | null, output: Record<string, unknown> | null) {
  const what = [input?.lead, input?.cliente, input?.proposta, input?.ticket].find(Boolean) as string | undefined;
  const did = output ? [
    output.tarefa && "tarefa criada", output.projeto && "projeto criado", output.jornada && "jornada iniciada",
    output.responsavel && "responsável definido",
    typeof output.notificacoes === "number" && `${output.notificacoes} aviso(s) enviado(s)`,
  ].filter(Boolean).join(", ") : "";
  return { what: what ?? "—", did };
}

export default async function AutomationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("automations.read");
  const sp = await searchParams;
  const ruleF = str(sp.rule);
  const statusF = str(sp.status);
  const supabase = await createClient();
  const since = daysAgoIso(30);
  const [{ data: rules, error }, { data: recent }, members] = await Promise.all([
    supabase.from("automation_rules").select("id, rule_key, name, description, trigger_event, is_active, conditions, last_run_at").not("rule_key", "is", null).order("created_at"),
    supabase.from("automation_runs").select("rule_id, status").gte("created_at", since).limit(5000),
    loadMembers(),
  ]);
  if (error) throw new Error(error.message);
  let q = supabase.from("automation_runs").select("id, rule_id, status, attempts, input, output, error, entity_type, entity_id, created_at").order("created_at", { ascending: false }).limit(60);
  if (ruleF) q = q.eq("rule_id", ruleF);
  if (statusF) q = q.eq("status", statusF);
  const { data: runs } = await q;
  const names = new Map((rules ?? []).map((r) => [r.id, r.name]));
  const lastRun = (rules ?? []).map((r) => r.last_run_at).filter(Boolean).sort().at(-1) ?? null;
  const ORDER = ["lead_distribuir", "lead_sem_contato", "proposta_followup", "venda_implantacao", "cliente_jornada", "d30_tarefa", "ticket_atrasado", "health_baixo", "cliente_sem_contato", "expansao_notificar"];
  const views: RuleView[] = [...(rules ?? [])].sort((a, b) => ORDER.indexOf(a.rule_key!) - ORDER.indexOf(b.rule_key!)).map((r) => ({
    id: r.id, key: r.rule_key!, name: r.name, description: r.description, trigger: r.trigger_event, active: r.is_active,
    conditions: (r.conditions ?? {}) as Record<string, unknown>, lastRun: r.last_run_at,
    ok30: (recent ?? []).filter((x) => x.rule_id === r.id && x.status === "sucesso").length,
    fail30: (recent ?? []).filter((x) => x.rule_id === r.id && x.status === "falha").length,
  }));
  const canEdit = s.permissions.has("automations.update");

  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <PageHeader title="Automações" description={`Regras que trabalham sozinhas: distribuem leads, criam tarefas e avisam a equipe. ${lastRun ? `Última verificação: ${fmtLocal(lastRun)}.` : "Ainda não houve verificação."}`}
        actions={canEdit ? <RunNowButton /> : undefined} />
      {!views.length ? <Card><CardContent><EmptyState icon={Workflow} title="Nenhuma regra" description="As regras padrão são criadas junto com a organização." /></CardContent></Card> : (
        <div className="grid gap-4 md:grid-cols-2">{views.map((r) => <RuleCard key={r.id} rule={r} members={members} canEdit={canEdit} />)}</div>
      )}
      <Card>
        <CardHeader><CardTitle>Histórico de execuções</CardTitle><CardDescription>Cada ação fica registrada. Falhas são tentadas de novo até 3 vezes.</CardDescription></CardHeader>
        <CardContent className="grid gap-3">
          <ListFilters action="/automations" placeholder="" clearHref="/automations" hideSearch
            selects={[
              { name: "rule", label: "Regra", value: ruleF, options: (rules ?? []).map((r) => ({ value: r.id, label: r.name })) },
              { name: "status", label: "Status", value: statusF, options: Object.entries(RUN_STATUS).map(([value, label]) => ({ value, label })) },
            ]} />
          {!runs?.length ? <p className="text-sm text-muted-foreground">Nenhuma execução {ruleF || statusF ? "com esses filtros" : "ainda"}.</p> : (
            <Table className="min-w-[760px]">
              <THead><TR><TH>Quando</TH><TH>Regra</TH><TH>Sobre</TH><TH>Resultado</TH><TH>Status</TH></TR></THead>
              <TBody>
                {runs.map((r) => {
                  const d = describe(r.input as Record<string, unknown> | null, r.output as Record<string, unknown> | null);
                  const link = r.entity_type && r.entity_id ? ENTITY_LINK[r.entity_type]?.(r.entity_id) : undefined;
                  return (
                    <TR key={r.id}>
                      <TD className="whitespace-nowrap text-sm">{fmtLocal(r.created_at)}</TD>
                      <TD className="text-sm">{names.get(r.rule_id) ?? "—"}</TD>
                      <TD className="text-sm">{link ? <a href={link} className="font-medium hover:text-primary hover:underline">{d.what}</a> : d.what}</TD>
                      <TD className="text-sm">{r.status === "falha" ? <span className="text-destructive">{r.error}</span> : d.did || "—"}</TD>
                      <TD><Badge variant={RUN_STATUS_VARIANT[r.status as keyof typeof RUN_STATUS_VARIANT]}>{RUN_STATUS[r.status as keyof typeof RUN_STATUS]}</Badge>{r.attempts > 1 && <span className="block text-xs text-muted-foreground">tentativa {r.attempts}</span>}</TD>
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
