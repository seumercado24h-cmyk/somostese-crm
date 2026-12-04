import "server-only";
import { createClient } from "@/lib/supabase/server";
import { resolvePeriod, toISODate, type Period } from "@/lib/dates/period";
import { formatCurrency, formatDate, formatInteger, formatPercent } from "@/lib/formatting";

type Num = number | string | null;
export type ReportData = {
  vendas: { quantidade: Num; total: Num; recorrente: Num; projeto: Num; ticket_medio: Num };
  vendedores: { nome: string; quantidade: Num; total: Num; recorrente: Num; ticket_medio: Num }[];
  serie: { inicio: string; vendas: Num; receita_vendas: Num; leads: Num; mrr: Num }[];
  leads: { recebidos: Num; convertidos: Num; desqualificados: Num; em_aberto: Num; conversao: Num };
  origens: { origem: string; recebidos: Num; convertidos: Num }[];
  funil: { quantidade: Num; valor: Num; recorrente: Num; ponderado: Num; atrasadas: Num };
  previsao: { mes: string | null; quantidade: Num; valor: Num; ponderado: Num }[];
  clientes: { novos: Num; perdidos: Num; base_inicio: Num; ativos: Num; mrr_atual: Num; mrr_novo: Num; mrr_perdido: Num; churn: Num; retencao: Num };
  saude: { verde: Num; amarelo: Num; vermelho: Num; media: Num };
  atendimento: { tickets_abertos: Num; tickets_resolvidos: Num; tickets_no_prazo: Num; horas_resolucao: Num; atendimentos: Num; atendimentos_encerrados: Num; primeira_resposta_no_prazo: Num; satisfacao: Num };
  equipe: { nome: string; leads: Num; vendas: Num; vendas_total: Num; tarefas_concluidas: Num; tarefas_atrasadas: Num; tickets_resolvidos: Num; atendimentos: Num; interacoes: Num }[];
  servicos: { servico: string; vendas: Num; total: Num }[];
};

export const n = (v: Num | undefined) => (v == null || v === "" ? 0 : Number(v));
const uuidRe = /^[0-9a-f-]{36}$/i;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export type ReportFilters = { period: Period; owner: string; team: string; service: string };

export function parseReportFilters(sp: Record<string, string | string[] | undefined>): ReportFilters {
  const pick = (k: string) => (uuidRe.test(one(sp[k])) ? one(sp[k]) : "");
  return { period: resolvePeriod(sp), owner: pick("colaborador"), team: pick("equipe"), service: pick("servico") };
}

/** Período anterior com o mesmo número de dias, para comparação. */
export function previousPeriod(p: Period) {
  const from = new Date(`${p.from}T12:00:00`);
  const to = new Date(`${p.to}T12:00:00`);
  const days = Math.round((to.getTime() - from.getTime()) / 864e5) + 1;
  const pTo = new Date(from); pTo.setDate(pTo.getDate() - 1);
  const pFrom = new Date(pTo); pFrom.setDate(pFrom.getDate() - (days - 1));
  return { from: toISODate(pFrom), to: toISODate(pTo) };
}

export async function loadReport(f: ReportFilters) {
  const supabase = await createClient();
  const args = { p_owner: f.owner || undefined, p_team: f.team || undefined, p_service: f.service || undefined, p_bucket: f.period.granularity };
  const prev = previousPeriod(f.period);
  const [cur, old] = await Promise.all([
    supabase.rpc("report_data", { p_from: f.period.from, p_to: f.period.to, ...args }),
    supabase.rpc("report_data", { p_from: prev.from, p_to: prev.to, ...args }),
  ]);
  if (cur.error) throw new Error(cur.error.message);
  return { cur: cur.data as unknown as ReportData, prev: (old.data ?? null) as unknown as ReportData | null, prevPeriod: prev };
}

export type Table = { key: string; title: string; columns: string[]; rows: (string | number)[][]; raw: (string | number)[][] };

const money = (v: Num) => formatCurrency(n(v));
const monthLabel = (iso: string | null) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) : "Sem previsão de fechamento");

/** Todas as tabelas do relatório: usadas na tela, na exportação (CSV/Excel) e na versão para PDF. */
export function reportTables(d: ReportData): Table[] {
  const t = (key: string, title: string, columns: string[], data: { show: (string | number)[]; raw: (string | number)[] }[]): Table =>
    ({ key, title, columns, rows: data.map((x) => x.show), raw: data.map((x) => x.raw) });
  return [
    t("vendedores", "Vendas por vendedor", ["Vendedor", "Vendas", "Total vendido", "Recorrente (mês)", "Ticket médio"],
      d.vendedores.map((v) => ({ show: [v.nome, formatInteger(n(v.quantidade)), money(v.total), money(v.recorrente), money(v.ticket_medio)], raw: [v.nome, n(v.quantidade), n(v.total), n(v.recorrente), n(v.ticket_medio)] }))),
    t("periodo", "Vendas, leads e MRR por período", ["Início", "Leads", "Vendas", "Receita de vendas", "MRR no fim"],
      d.serie.map((s) => ({ show: [formatDate(s.inicio), formatInteger(n(s.leads)), formatInteger(n(s.vendas)), money(s.receita_vendas), money(s.mrr)], raw: [s.inicio, n(s.leads), n(s.vendas), n(s.receita_vendas), n(s.mrr)] }))),
    t("origens", "Conversão de leads por origem", ["Origem", "Recebidos", "Convertidos", "Conversão"],
      d.origens.map((o) => { const c = n(o.recebidos) ? (n(o.convertidos) / n(o.recebidos)) * 100 : 0; return { show: [o.origem, formatInteger(n(o.recebidos)), formatInteger(n(o.convertidos)), formatPercent(c)], raw: [o.origem, n(o.recebidos), n(o.convertidos), Math.round(c * 10) / 10] }; })),
    t("servicos", "Vendas por serviço", ["Serviço", "Vendas", "Total nos itens"],
      d.servicos.map((s) => ({ show: [s.servico, formatInteger(n(s.vendas)), money(s.total)], raw: [s.servico, n(s.vendas), n(s.total)] }))),
    t("previsao", "Previsão de vendas (oportunidades abertas)", ["Mês previsto", "Oportunidades", "Valor total", "Valor ponderado"],
      d.previsao.map((p) => ({ show: [monthLabel(p.mes), formatInteger(n(p.quantidade)), money(p.valor), money(p.ponderado)], raw: [p.mes ?? "", n(p.quantidade), n(p.valor), n(p.ponderado)] }))),
    t("equipe", "Desempenho e produtividade da equipe", ["Colaborador", "Leads", "Vendas", "Total vendido", "Tarefas concluídas", "Tarefas atrasadas", "Tickets resolvidos", "Atendimentos", "Interações"],
      d.equipe.map((e) => ({ show: [e.nome, formatInteger(n(e.leads)), formatInteger(n(e.vendas)), money(e.vendas_total), formatInteger(n(e.tarefas_concluidas)), formatInteger(n(e.tarefas_atrasadas)), formatInteger(n(e.tickets_resolvidos)), formatInteger(n(e.atendimentos)), formatInteger(n(e.interacoes))],
        raw: [e.nome, n(e.leads), n(e.vendas), n(e.vendas_total), n(e.tarefas_concluidas), n(e.tarefas_atrasadas), n(e.tickets_resolvidos), n(e.atendimentos), n(e.interacoes)] }))),
  ];
}

/** Indicadores principais (linha de resumo do relatório). */
export function reportKpis(d: ReportData) {
  const a = d.atendimento;
  return [
    ["Vendas no período", formatInteger(n(d.vendas.quantidade)), n(d.vendas.quantidade)],
    ["Total vendido", money(d.vendas.total), n(d.vendas.total)],
    ["Ticket médio", money(d.vendas.ticket_medio), n(d.vendas.ticket_medio)],
    ["Leads recebidos", formatInteger(n(d.leads.recebidos)), n(d.leads.recebidos)],
    ["Conversão de leads", formatPercent(n(d.leads.conversao)), n(d.leads.conversao)],
    ["MRR atual", money(d.clientes.mrr_atual), n(d.clientes.mrr_atual)],
    ["MRR novo", money(d.clientes.mrr_novo), n(d.clientes.mrr_novo)],
    ["MRR perdido", money(d.clientes.mrr_perdido), n(d.clientes.mrr_perdido)],
    ["Clientes novos", formatInteger(n(d.clientes.novos)), n(d.clientes.novos)],
    ["Clientes perdidos", formatInteger(n(d.clientes.perdidos)), n(d.clientes.perdidos)],
    ["Churn", formatPercent(n(d.clientes.churn)), n(d.clientes.churn)],
    ["Retenção", formatPercent(n(d.clientes.retencao)), n(d.clientes.retencao)],
    ["Oportunidades abertas", formatInteger(n(d.funil.quantidade)), n(d.funil.quantidade)],
    ["Previsão ponderada", money(d.funil.ponderado), n(d.funil.ponderado)],
    ["Health Score médio", formatInteger(n(d.saude.media)), n(d.saude.media)],
    ["Tickets resolvidos", formatInteger(n(a.tickets_resolvidos)), n(a.tickets_resolvidos)],
    ["Tickets no prazo (SLA)", a.tickets_no_prazo == null ? "—" : formatPercent(n(a.tickets_no_prazo)), n(a.tickets_no_prazo)],
    ["Atendimentos encerrados", formatInteger(n(a.atendimentos_encerrados)), n(a.atendimentos_encerrados)],
    ["1ª resposta no prazo", a.primeira_resposta_no_prazo == null ? "—" : formatPercent(n(a.primeira_resposta_no_prazo)), n(a.primeira_resposta_no_prazo)],
    ["Satisfação média", a.satisfacao == null ? "—" : `${String(a.satisfacao).replace(".", ",")} / 5`, n(a.satisfacao)],
  ] as const;
}

export async function loadFilterOptions() {
  const supabase = await createClient();
  const [{ data: teams }, { data: services }, { data: members }] = await Promise.all([
    supabase.from("teams").select("id, name").order("name"),
    supabase.from("services").select("id, name").order("name"),
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
  ]);
  return {
    teams: (teams ?? []).map((t) => ({ value: t.id, label: t.name })),
    services: (services ?? []).map((s) => ({ value: s.id, label: s.name })),
    members: (members ?? []).map((m) => ({ value: m.id, label: m.full_name })),
  };
}

export function filterQuery(f: ReportFilters, extra: Record<string, string> = {}) {
  const sp = new URLSearchParams({ periodo: "custom", de: f.period.from, ate: f.period.to, agrupar: f.period.granularity, ...extra });
  if (f.owner) sp.set("colaborador", f.owner);
  if (f.team) sp.set("equipe", f.team);
  if (f.service) sp.set("servico", f.service);
  return sp.toString();
}
