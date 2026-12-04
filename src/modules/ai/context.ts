import "server-only";
import { createClient } from "@/lib/supabase/server";
import { companyName } from "@/modules/commercial/queries";
import { TICKET_CATEGORIES, TICKET_PRIORITY } from "@/lib/validation/operations";

export const AI_KINDS = {
  cliente: { label: "Resumo do cliente, riscos e oportunidades", target: "Cliente" },
  oportunidade: { label: "Próximos passos de uma negociação", target: "Negociação" },
  atendimento: { label: "Resumo do atendimento e resposta sugerida", target: "Atendimento" },
  ticket: { label: "Classificar solicitação e sugerir resposta", target: "Ticket" },
  relatorio: { label: "Relatório executivo do período", target: "Período" },
} as const;
export type AiKind = keyof typeof AI_KINDS;

export function aiConfigured() {
  return !!process.env.ANTHROPIC_API_KEY;
}

const d = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" }) : "—");
const cut = (s: string | null | undefined, n = 400) => (s ? (s.length > n ? `${s.slice(0, n)}…` : s) : "");

/**
 * Monta o contexto com o cliente do Supabase do próprio usuário: a IA só vê o que essa pessoa pode ver.
 * Telefones, e-mails e documentos não são enviados (LGPD: só o necessário para a análise).
 */
export async function buildContext(kind: AiKind, id: string, extra: { from?: string; to?: string } = {}): Promise<{ label: string; task: string; data: string } | null> {
  const supabase = await createClient();

  if (kind === "cliente") {
    const { data: c } = await supabase.from("companies").select("id, legal_name, trade_name, segment, size, status, customer_since, is_strategic, notes").eq("id", id).maybeSingle();
    if (!c) return null;
    const [subs, health, journey, inter, tickets, actions, opps, projects, tasks] = await Promise.all([
      supabase.from("subscriptions").select("description, monthly_amount, status, started_at").eq("company_id", id),
      supabase.from("health_scores").select("score, status, factors, calculated_at").eq("company_id", id).order("calculated_at", { ascending: false }).limit(3),
      supabase.from("customer_journeys").select("stage, status, due_date, notes").eq("company_id", id).order("started_at"),
      supabase.from("interactions").select("type, summary, occurred_at").eq("company_id", id).order("occurred_at", { ascending: false }).limit(25),
      supabase.from("tickets").select("subject, category, priority, status, opened_at, due_at").eq("company_id", id).order("opened_at", { ascending: false }).limit(15),
      supabase.from("success_actions").select("type, title, status, satisfaction, reason, created_at").eq("company_id", id).order("created_at", { ascending: false }).limit(15),
      supabase.from("opportunities").select("title, amount, recurring_amount, status, expected_close_date").eq("company_id", id).order("created_at", { ascending: false }).limit(10),
      supabase.from("projects").select("name, status, due_date").eq("company_id", id).limit(10),
      supabase.from("tasks").select("title, status, due_at").eq("company_id", id).in("status", ["pendente", "em_andamento"]).limit(15),
    ]);
    const lines = [
      `Cliente: ${companyName(c)} · status ${c.status}${c.segment ? ` · segmento ${c.segment}` : ""}${c.size ? ` · porte ${c.size}` : ""}${c.is_strategic ? " · ESTRATÉGICO" : ""}`,
      `Cliente desde: ${c.customer_since ?? "—"}`,
      c.notes ? `Observações internas: ${cut(c.notes, 600)}` : "",
      `Assinaturas: ${(subs.data ?? []).map((s) => `${s.description ?? "fee"} R$ ${s.monthly_amount}/mês (${s.status}, desde ${s.started_at})`).join("; ") || "nenhuma"}`,
      `Health Score (mais recente primeiro): ${(health.data ?? []).map((h) => `${h.score} ${h.status} em ${d(h.calculated_at)}`).join("; ") || "sem cálculo"}`,
      health.data?.[0] ? `Fatores atuais: ${JSON.stringify(health.data[0].factors)}` : "",
      `Jornada: ${(journey.data ?? []).map((j) => `${j.stage} (${j.status}${j.due_date ? `, prazo ${j.due_date}` : ""})${j.notes ? ` — ${cut(j.notes, 200)}` : ""}`).join(" → ") || "sem jornada"}`,
      `Interações recentes:\n${(inter.data ?? []).map((i) => `- ${d(i.occurred_at)} [${i.type}] ${cut(i.summary, 300)}`).join("\n") || "- nenhuma registrada"}`,
      `Tickets:\n${(tickets.data ?? []).map((t) => `- ${d(t.opened_at)} ${t.subject} (${t.category}, ${t.priority}, ${t.status})`).join("\n") || "- nenhum"}`,
      `Ações de Customer Success:\n${(actions.data ?? []).map((a) => `- ${d(a.created_at)} [${a.type}] ${a.title} (${a.status})${a.satisfaction ? ` nota ${a.satisfaction}/5` : ""}${a.reason ? ` motivo: ${a.reason}` : ""}`).join("\n") || "- nenhuma"}`,
      `Negociações: ${(opps.data ?? []).map((o) => `${o.title} R$ ${o.amount} (${o.status}${o.expected_close_date ? `, previsão ${o.expected_close_date}` : ""})`).join("; ") || "nenhuma"}`,
      `Projetos: ${(projects.data ?? []).map((p) => `${p.name} (${p.status}${p.due_date ? `, prazo ${p.due_date}` : ""})`).join("; ") || "nenhum"}`,
      `Tarefas abertas: ${(tasks.data ?? []).map((t) => `${t.title}${t.due_at ? ` até ${d(t.due_at)}` : ""}`).join("; ") || "nenhuma"}`,
    ];
    return {
      label: companyName(c),
      task: "Resuma o histórico deste cliente e entregue: 1) Resumo do relacionamento; 2) Riscos de cancelamento (com os sinais nos dados); 3) Oportunidades de venda ou expansão; 4) Próximos passos recomendados, em ordem de prioridade, com responsável sugerido quando fizer sentido.",
      data: lines.filter(Boolean).join("\n"),
    };
  }

  if (kind === "oportunidade") {
    const { data: o } = await supabase.from("opportunities")
      .select("id, title, amount, recurring_amount, probability, expected_close_date, status, notes, competitors, lost_reason, created_at, stage:pipeline_stages(name), company:companies(id, legal_name, trade_name, segment, status)")
      .eq("id", id).maybeSingle();
    if (!o) return null;
    const co = o.company as unknown as { id: string; legal_name: string; trade_name: string | null; segment: string | null; status: string } | null;
    const [inter, props] = await Promise.all([
      supabase.from("interactions").select("type, summary, occurred_at").or(`opportunity_id.eq.${id}${co ? `,company_id.eq.${co.id}` : ""}`).order("occurred_at", { ascending: false }).limit(20),
      supabase.from("proposals").select("number, title, status, monthly_amount, one_time_amount, sent_at, valid_until").eq("opportunity_id", id),
    ]);
    return {
      label: o.title,
      task: "Analise esta negociação e entregue: 1) Situação atual em 2 ou 3 frases; 2) Objeções ou riscos de perder; 3) Próximos passos comerciais concretos para os próximos 7 dias; 4) Uma mensagem curta de follow-up pronta para o WhatsApp.",
      data: [
        `Negociação: ${o.title} · etapa ${(o.stage as unknown as { name: string } | null)?.name ?? "—"} · status ${o.status}`,
        `Valor: R$ ${o.amount} (recorrente R$ ${o.recurring_amount ?? 0}/mês) · probabilidade ${o.probability ?? "—"}% · previsão ${o.expected_close_date ?? "—"} · criada em ${d(o.created_at)}`,
        co ? `Empresa: ${companyName(co)} (${co.status}${co.segment ? `, ${co.segment}` : ""})` : "",
        o.competitors ? `Concorrentes: ${cut(o.competitors, 300)}` : "",
        o.notes ? `Anotações: ${cut(o.notes, 800)}` : "",
        `Propostas: ${(props.data ?? []).map((p) => `nº ${p.number} ${p.title} (${p.status}, R$ ${p.monthly_amount}/mês + R$ ${p.one_time_amount}${p.sent_at ? `, enviada ${d(p.sent_at)}` : ""})`).join("; ") || "nenhuma"}`,
        `Interações:\n${(inter.data ?? []).map((i) => `- ${d(i.occurred_at)} [${i.type}] ${cut(i.summary, 300)}`).join("\n") || "- nenhuma"}`,
      ].filter(Boolean).join("\n"),
    };
  }

  if (kind === "atendimento") {
    const { data: c } = await supabase.from("conversations").select("id, protocol, subject, channel, status, priority, created_at, company:companies(legal_name, trade_name)").eq("id", id).maybeSingle();
    if (!c) return null;
    const { data: msgs } = await supabase.from("messages").select("direction, body, sent_at").eq("conversation_id", id).order("sent_at", { ascending: false }).limit(40);
    const co = c.company as unknown as { legal_name: string; trade_name: string | null } | null;
    return {
      label: `${c.protocol} · ${c.subject ?? "Atendimento"}`,
      task: "Resuma este atendimento (o que o cliente pediu, o que já foi feito, o que está pendente) e escreva uma sugestão de próxima resposta ao cliente, cordial e objetiva, pronta para o colaborador revisar e enviar.",
      data: [
        `Atendimento ${c.protocol} · canal ${c.channel} · status ${c.status} · prioridade ${c.priority} · aberto em ${d(c.created_at)}`,
        co ? `Cliente: ${companyName(co)}` : "",
        `Assunto: ${c.subject ?? "—"}`,
        `Mensagens (da mais antiga para a mais recente):\n${[...(msgs ?? [])].reverse().map((m) => `- ${d(m.sent_at)} ${m.direction === "entrada" ? "CLIENTE" : m.direction === "saida" ? "EQUIPE" : "NOTA INTERNA"}: ${cut(m.body, 600)}`).join("\n") || "- sem mensagens"}`,
      ].filter(Boolean).join("\n"),
    };
  }

  if (kind === "ticket") {
    const { data: t } = await supabase.from("tickets").select("id, protocol, subject, description, category, priority, status, opened_at, company:companies(legal_name, trade_name)").eq("id", id).maybeSingle();
    if (!t) return null;
    const { data: notes } = await supabase.from("ticket_notes").select("kind, body, created_at").eq("ticket_id", id).order("created_at").limit(30);
    const co = t.company as unknown as { legal_name: string; trade_name: string | null } | null;
    return {
      label: `${t.protocol} · ${t.subject}`,
      task: `Classifique esta solicitação e entregue: 1) Categoria sugerida (uma de: ${Object.values(TICKET_CATEGORIES).join(", ")}); 2) Prioridade sugerida (uma de: ${Object.values(TICKET_PRIORITY).join(", ")}) com o motivo; 3) Resumo do problema; 4) Sugestão de resposta ao cliente, pronta para revisar e enviar. Diga se a classificação atual já está correta.`,
      data: [
        `Ticket ${t.protocol} · categoria atual ${t.category} · prioridade atual ${t.priority} · status ${t.status} · aberto em ${d(t.opened_at)}`,
        co ? `Cliente: ${companyName(co)}` : "",
        `Assunto: ${t.subject}`,
        t.description ? `Descrição: ${cut(t.description, 1500)}` : "",
        `Histórico:\n${(notes ?? []).map((n) => `- ${d(n.created_at)} [${n.kind}] ${cut(n.body, 400)}`).join("\n") || "- sem comentários"}`,
      ].filter(Boolean).join("\n"),
    };
  }

  if (kind === "relatorio") {
    const from = extra.from, to = extra.to;
    if (!from || !to) return null;
    const { data, error } = await supabase.rpc("report_data", { p_from: from, p_to: to, p_bucket: "month" });
    if (error || !data) return null;
    return {
      label: `${from.split("-").reverse().join("/")} a ${to.split("-").reverse().join("/")}`,
      task: "Escreva um relatório executivo para a diretoria da agência com: 1) Resumo do período em 3 frases; 2) Destaques positivos; 3) Pontos de atenção (churn, SLA, clientes em risco, funil); 4) Recomendações práticas para o próximo período. Use os números dos dados, em reais e porcentagens, sem inventar valores.",
      data: `Indicadores do período (JSON calculado pelo CRM):\n${JSON.stringify(data)}`,
    };
  }
  return null;
}
