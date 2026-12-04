import "server-only";
import { createClient } from "@/lib/supabase/server";
import { companyName } from "@/modules/commercial/queries";
import type { JourneyStage } from "@/lib/validation/cs";

export type HealthStatus = "verde" | "amarelo" | "vermelho";
export type Factors = Record<string, ({ valor: number } & Record<string, unknown>) | null>;
export type CsClient = {
  id: string; name: string; strategic: boolean; ownerId: string | null; ownerName: string | null;
  score: number | null; status: HealthStatus | null; previous: number | null; daysNoContact: number | null; factors: Factors | null; calculatedAt: string | null;
  stage: JourneyStage | null; stageDue: string | null; mrr: number; openActions: number; expansion: number; renewal: string | null;
};

const STALE_MS = 12 * 3600e3;

/** Clientes ativos com a última nota de saúde, etapa da jornada e receita. Recalcula a saúde se estiver desatualizada. */
export async function loadCsClients(): Promise<CsClient[]> {
  const supabase = await createClient();
  const { data: companies, error } = await supabase
    .from("companies")
    .select("id, legal_name, trade_name, is_strategic, account_owner_id, owner:profiles!companies_account_owner_id_fkey(full_name)")
    .eq("status", "cliente")
    .order("legal_name");
  if (error) throw new Error(error.message);
  if (!companies?.length) return [];
  const ids = companies.map((c) => c.id);

  // "extra" muda a URL da segunda busca: o Next memoriza GETs iguais dentro da mesma renderização.
  const loadScores = async (extra = 0) => {
    const { data } = await supabase.from("health_scores").select("company_id, score, status, factors, calculated_at").in("company_id", ids).order("calculated_at", { ascending: false }).limit(ids.length * 6 + extra);
    const map = new Map<string, NonNullable<typeof data>>();
    for (const s of data ?? []) { const l = map.get(s.company_id) ?? []; if (l.length < 2) l.push(s); map.set(s.company_id, l); }
    return map;
  };
  let scores = await loadScores();
  const stale = ids.some((id) => { const s = scores.get(id)?.[0]; return !s || Date.now() - new Date(s.calculated_at).getTime() > STALE_MS; });
  if (stale) {
    const { error: rpcError } = await supabase.rpc("recalculate_health");
    if (!rpcError) scores = await loadScores(1);
  }

  const today = new Date().toISOString().slice(0, 10);
  const in60 = new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10);
  const [{ data: journeys }, { data: subs }, { data: actions }, { data: contracts }] = await Promise.all([
    supabase.from("customer_journeys").select("company_id, stage, due_date").in("company_id", ids).eq("status", "em_andamento"),
    supabase.from("subscriptions").select("company_id, monthly_amount").in("company_id", ids).eq("status", "ativa"),
    supabase.from("success_actions").select("company_id, type").in("company_id", ids).in("status", ["pendente", "em_andamento"]),
    supabase.from("contracts").select("company_id, renewal_date, end_date").in("company_id", ids).eq("status", "ativo"),
  ]);

  return companies.map((c) => {
    const [last, prev] = scores.get(c.id) ?? [];
    const f = (last?.factors ?? null) as Factors | null;
    const j = journeys?.find((x) => x.company_id === c.id);
    const acts = actions?.filter((a) => a.company_id === c.id) ?? [];
    const renewal = (contracts ?? [])
      .filter((k) => k.company_id === c.id)
      .map((k) => k.renewal_date ?? k.end_date)
      .filter((d): d is string => !!d && d >= today && d <= in60)
      .sort()[0] ?? null;
    return {
      id: c.id, name: companyName(c), strategic: !!c.is_strategic, ownerId: c.account_owner_id,
      ownerName: (c.owner as unknown as { full_name: string } | null)?.full_name ?? null,
      score: last?.score ?? null, status: (last?.status as HealthStatus) ?? null, previous: prev?.score ?? null,
      daysNoContact: (f?.contato?.dias_sem_contato as number | null | undefined) ?? null, factors: f, calculatedAt: last?.calculated_at ?? null,
      stage: (j?.stage as JourneyStage) ?? null, stageDue: j?.due_date ?? null,
      mrr: (subs ?? []).filter((s) => s.company_id === c.id).reduce((a, s) => a + Number(s.monthly_amount), 0),
      openActions: acts.length, expansion: acts.filter((a) => a.type === "expansao").length, renewal,
    };
  });
}

export const FACTOR_LABELS: Record<string, { label: string; detail: (f: Record<string, unknown>) => string }> = {
  contato: { label: "Frequência de contato", detail: (f) => (f.dias_sem_contato == null ? "Nenhum contato registrado" : `Último contato há ${f.dias_sem_contato} dia(s)`) },
  atendimento: { label: "Histórico de atendimento", detail: (f) => `${f.tickets_abertos} ticket(s) aberto(s), ${f.tickets_atrasados} atrasado(s), ${f.tickets_criticos} crítico(s)` },
  reclamacoes: { label: "Reclamações (90 dias)", detail: (f) => (Number(f.quantidade_90d) ? `${f.quantidade_90d} reclamação(ões) ou avaliação(ões) ruins` : "Nenhuma reclamação") },
  pendencias: { label: "Pendências", detail: (f) => `${f.tarefas_atrasadas} tarefa(s) e ${f.entregas_atrasadas} entrega(s) atrasada(s)` },
  satisfacao: { label: "Satisfação", detail: (f) => (f.media == null ? "Sem avaliações ainda (nota neutra)" : `Média ${String(f.media).replace(".", ",")} de 5`) },
  uso: { label: "Utilização dos serviços", detail: (f) => [f.fee_ativo ? "Fee ativo" : "Sem fee ativo", f.projeto_ou_campanha_ativa ? "projeto ou campanha em andamento" : "nenhum projeto ou campanha em andamento"].join(", ") },
  financeiro: { label: "Inadimplência", detail: (f) => (Number(f.faturas_vencidas) ? `${f.faturas_vencidas} fatura(s) vencida(s)` : "Faturas em dia") },
  risco: { label: "Risco de cancelamento", detail: (f) => (Number(f.alertas_abertos) ? `${f.alertas_abertos} alerta(s) de risco em aberto` : "Nenhum alerta de risco aberto") },
};

export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const fmtDate = (d: string) => d.split("-").reverse().join("/");

/** A nota de saúde é refeita quando tem mais de 12 horas. */
export function isStale(iso: string | null | undefined) {
  return !iso || Date.now() - new Date(iso).getTime() > STALE_MS;
}
