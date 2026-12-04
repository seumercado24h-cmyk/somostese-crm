import { z } from "zod";

const opt = (max: number) => z.string().trim().max(max, `Máximo de ${max} caracteres`).optional().transform((v) => v || null);
const optUuid = z.union([z.literal(""), z.uuid("Seleção inválida")]).optional().transform((v) => v || null);
const optDate = z.union([z.literal(""), z.iso.date("Data inválida")]).optional().transform((v) => v || null);

/** Etapas da jornada agrupadas pelo Método TESE. */
export const JOURNEY_STAGES = {
  boas_vindas: { label: "Boas-vindas", step: "Território" },
  implantacao: { label: "Implantação", step: "Território" },
  ativacao: { label: "Ativação", step: "Estratégia" },
  acompanhamento_inicial: { label: "Acompanhamento inicial", step: "Estratégia" },
  d30: { label: "D+30", step: "Sistema" },
  d90: { label: "D+90", step: "Sistema" },
  recorrente: { label: "Acompanhamento recorrente", step: "Evolução" },
  renovacao: { label: "Renovação", step: "Evolução" },
  expansao: { label: "Expansão", step: "Evolução" },
  retencao: { label: "Retenção", step: "Evolução" },
} as const;
export type JourneyStage = keyof typeof JOURNEY_STAGES;
export const JOURNEY_ORDER = Object.keys(JOURNEY_STAGES) as JourneyStage[];

export const HEALTH = {
  verde: { label: "Saudável", variant: "success" },
  amarelo: { label: "Atenção", variant: "warning" },
  vermelho: { label: "Risco", variant: "destructive" },
} as const;

export const SUCCESS_TYPES = {
  plano_acao: "Plano de ação", preventiva: "Contato preventivo", risco: "Alerta de risco",
  expansao: "Oportunidade de expansão", feedback: "Feedback do cliente", satisfacao: "Pesquisa de satisfação",
} as const;
export const SUCCESS_STATUS = { pendente: "Pendente", em_andamento: "Em andamento", concluida: "Concluída", cancelada: "Cancelada" } as const;
export const DISSATISFACTION_REASONS = [
  "Resultado abaixo do esperado", "Prazo de entrega", "Qualidade das peças", "Comunicação / retorno lento", "Preço / custo-benefício",
  "Mudança de estratégia do cliente", "Problema financeiro do cliente", "Outro",
] as const;

export const successActionSchema = z
  .object({
    companyId: z.uuid(),
    type: z.enum(Object.keys(SUCCESS_TYPES) as [keyof typeof SUCCESS_TYPES], { message: "Selecione o tipo" }),
    title: z.string().trim().min(3, "Descreva a ação").max(200),
    description: opt(4000),
    ownerId: optUuid,
    dueDate: optDate,
    satisfaction: z.union([z.literal(""), z.enum(["1", "2", "3", "4", "5"])]).optional().transform((v) => (v ? Number(v) : null)),
    reason: opt(120),
  })
  .refine((d) => d.type !== "feedback" || d.satisfaction !== null, { path: ["satisfaction"], message: "Informe a nota do cliente" })
  .refine((d) => !(d.type === "feedback" && (d.satisfaction ?? 5) <= 3) || !!d.reason, { path: ["reason"], message: "Informe o motivo da insatisfação" });

export const actionStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(Object.keys(SUCCESS_STATUS) as [keyof typeof SUCCESS_STATUS]),
  outcome: opt(2000),
});
