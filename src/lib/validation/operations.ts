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
