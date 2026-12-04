import { z } from "zod";

const opt = (max: number) => z.string().trim().max(max, `Máximo de ${max} caracteres`).optional().transform((v) => v || null);
const optUuid = z.union([z.literal(""), z.uuid("Seleção inválida")]).optional().transform((v) => v || null);
const optDate = z.union([z.literal(""), z.iso.date("Data inválida")]).optional().transform((v) => v || null);
const enumOf = <T extends Record<string, string>>(o: T, message: string) => z.enum(Object.keys(o) as [keyof T & string], { message });

export const PROJECT_STATUS = { planejamento: "Planejamento", em_andamento: "Em andamento", pausado: "Pausado", concluido: "Concluído", cancelado: "Cancelado" } as const;
export const PROJECT_STATUS_VARIANT = { planejamento: "neutral", em_andamento: "brand", pausado: "warning", concluido: "success", cancelado: "outline" } as const;

export const TASK_STATUS = { pendente: "Pendente", em_andamento: "Em andamento", concluida: "Concluída", cancelada: "Cancelada" } as const;
export const TASK_PRIORITY = { baixa: "Baixa", media: "Média", alta: "Alta", urgente: "Urgente" } as const;
export const TASK_PRIORITY_VARIANT = { baixa: "outline", media: "neutral", alta: "warning", urgente: "destructive" } as const;

export const DELIVERABLE_STATUS = {
  a_fazer: "A fazer", em_producao: "Em produção", em_revisao: "Revisão interna", aguardando_aprovacao: "Aguardando cliente",
  ajustes: "Ajustes", aprovado: "Aprovado", entregue: "Entregue",
} as const;
export const DELIVERABLE_STATUS_VARIANT = {
  a_fazer: "outline", em_producao: "brand", em_revisao: "neutral", aguardando_aprovacao: "warning", ajustes: "destructive", aprovado: "success", entregue: "success",
} as const;
export const DELIVERABLE_TYPES = ["Post / carrossel", "Vídeo / reels", "Campanha de mídia", "Site / landing page", "Identidade visual", "Texto / roteiro", "Relatório", "Fotografia", "Outro"] as const;
export const APPROVAL_STATUS = { pendente: "Enviada ao cliente", aprovado: "Aprovada", reprovado: "Pediu ajustes" } as const;

export const projectSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome do projeto").max(200),
    companyId: z.uuid("Selecione a empresa"),
    contractId: optUuid,
    managerId: optUuid,
    status: enumOf(PROJECT_STATUS, "Selecione o status"),
    startDate: optDate,
    dueDate: optDate,
    description: opt(4000),
  })
  .refine((d) => !d.startDate || !d.dueDate || d.dueDate >= d.startDate, { path: ["dueDate"], message: "O prazo deve ser depois do início" });

/** datetime-local sem fuso: a TESE opera em Fortaleza (UTC-3). */
const localDateTime = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? `${v}:00-03:00` : /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T18:00:00-03:00` : v) : null))
  .refine((d) => d === null || !Number.isNaN(d.getTime()), "Data inválida")
  .transform((d) => (d ? d.toISOString() : null));

export const taskSchema = z.object({
  title: z.string().trim().min(2, "Descreva a tarefa").max(200, "Máximo de 200 caracteres"),
  description: opt(4000),
  assigneeId: optUuid,
  companyId: optUuid,
  projectId: optUuid,
  deliverableId: optUuid,
  dueAt: localDateTime,
  priority: enumOf(TASK_PRIORITY, "Selecione a prioridade"),
  status: enumOf(TASK_STATUS, "Selecione o status").optional().default("pendente"),
  isShared: z.union([z.literal("on"), z.literal("")]).optional().transform((v) => v === "on"),
});

export const deliverableSchema = z.object({
  title: z.string().trim().min(2, "Informe o título da entrega").max(200),
  companyId: z.uuid("Selecione a empresa"),
  projectId: optUuid,
  type: opt(60),
  status: enumOf(DELIVERABLE_STATUS, "Selecione o status"),
  assigneeId: optUuid,
  dueDate: optDate,
  linkUrl: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || null)
    .refine((v) => v === null || (/^https?:\/\//i.test(v) && v.length <= 500), "Informe um link começando com https://"),
  description: opt(4000),
});

export const approvalSchema = z.object({
  deliverableId: z.uuid(),
  contactId: optUuid,
  status: enumOf(APPROVAL_STATUS, "Selecione o resultado"),
  comments: opt(2000),
}).refine((d) => d.status !== "reprovado" || !!d.comments, { path: ["comments"], message: "Descreva os ajustes pedidos" });

// ---------------- Campanhas ----------------
export const CAMPAIGN_PLATFORMS = { meta_ads: "Meta Ads", google_ads: "Google Ads", instagram: "Instagram (orgânico)", tiktok: "TikTok", linkedin: "LinkedIn", youtube: "YouTube", email: "E-mail", outro: "Outro" } as const;
export const CAMPAIGN_STATUS = { planejada: "Planejada", ativa: "Ativa", pausada: "Pausada", encerrada: "Encerrada" } as const;
export const CAMPAIGN_STATUS_VARIANT = { planejada: "neutral", ativa: "success", pausada: "warning", encerrada: "outline" } as const;
export const CAMPAIGN_OBJECTIVES = ["Gerar leads", "Vendas", "Tráfego para o site", "Mensagens no WhatsApp", "Reconhecimento de marca", "Engajamento", "Visualizações de vídeo", "Outro"] as const;

const moneyOrNull = z
  .string()
  .trim()
  .optional()
  .transform((v) => {
    if (!v) return null;
    const n = v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v;
    return Number(n.replace(/[^\d.-]/g, ""));
  })
  .refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v <= 999_999_999), "Valor inválido");

export const campaignSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome da campanha").max(200),
    companyId: z.uuid("Selecione o cliente"),
    projectId: optUuid,
    platform: enumOf(CAMPAIGN_PLATFORMS, "Selecione a plataforma"),
    objective: opt(80),
    status: enumOf(CAMPAIGN_STATUS, "Selecione o status"),
    budget: moneyOrNull,
    startDate: optDate,
    endDate: optDate,
  })
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, { path: ["endDate"], message: "O fim deve ser depois do início" });

const count = (label: string) => z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v.replace(/\./g, "").replace(/\s/g, "")) : 0))
  .refine((v) => Number.isInteger(v) && v >= 0 && v <= 9_999_999_999, `${label} inválido`);
const moneyZero = moneyOrNull.transform((v) => v ?? 0);

export const metricSchema = z
  .object({
    campaignId: z.uuid(),
    metricDate: z.iso.date("Informe a data"),
    impressions: count("Número"),
    clicks: count("Número"),
    spend: moneyZero,
    leads: count("Número"),
    conversions: count("Número"),
    revenue: moneyZero,
  })
  .refine((d) => d.clicks <= d.impressions || d.impressions === 0, { path: ["clicks"], message: "Mais cliques que impressões" })
  .refine((d) => d.impressions + d.clicks + d.spend + d.leads + d.conversions + d.revenue > 0, { path: ["impressions"], message: "Preencha ao menos um número" });

// ---------------- Briefings ----------------
export const BRIEFING_STATUS = { rascunho: "Rascunho", enviado: "Enviado ao cliente", aprovado: "Aprovado" } as const;
export const BRIEFING_STATUS_VARIANT = { rascunho: "neutral", enviado: "warning", aprovado: "success" } as const;
/** Campos do briefing organizados pelo Método TESE (Território → Estratégia → Sistema → Evolução). */
export const BRIEFING_SECTIONS = [
  { step: "Território", fields: [
    { key: "contexto", label: "Contexto do negócio", hint: "O que a empresa faz, momento atual, diferenciais" },
    { key: "publico", label: "Público-alvo", hint: "Quem queremos alcançar: perfil, dores, onde está" },
    { key: "concorrentes", label: "Concorrentes e referências", hint: "Quem disputa o mesmo cliente; marcas que inspiram" },
  ] },
  { step: "Estratégia", fields: [
    { key: "objetivo", label: "Objetivo", hint: "O que precisa acontecer (ex.: 40 leads/mês, lançar produto)" },
    { key: "mensagem", label: "Mensagem principal", hint: "A ideia que o público precisa guardar" },
    { key: "tom", label: "Tom de voz", hint: "Como a marca fala; o que evitar" },
  ] },
  { step: "Sistema", fields: [
    { key: "entregaveis", label: "Entregáveis e canais", hint: "Peças, formatos e onde serão publicados" },
    { key: "prazos", label: "Prazos e datas importantes", hint: "Lançamentos, datas comemorativas, eventos" },
    { key: "verba", label: "Verba e restrições", hint: "Verba de mídia, aprovações necessárias, limites" },
  ] },
  { step: "Evolução", fields: [
    { key: "metricas", label: "Como vamos medir", hint: "Indicadores e metas de sucesso" },
    { key: "observacoes", label: "Observações", hint: "" },
  ] },
] as const;
export const BRIEFING_KEYS = BRIEFING_SECTIONS.flatMap((s) => s.fields.map((f) => f.key));

export const briefingSchema = z
  .object({
    title: z.string().trim().min(2, "Informe o título do briefing").max(200),
    companyId: z.uuid("Selecione o cliente"),
    projectId: optUuid,
    ownerId: optUuid,
    status: enumOf(BRIEFING_STATUS, "Selecione o status"),
    ...Object.fromEntries(BRIEFING_KEYS.map((k) => [k, opt(4000)])),
  })
  .refine((d) => !!(d as Record<string, unknown>).objetivo || d.status === "rascunho", { path: ["objetivo"], message: "Defina o objetivo antes de enviar ou aprovar" });
