import { z } from "zod";
import { isValidCnpj, isValidCpf, onlyDigits, UFS } from "./br";

/** Texto opcional: string vazia vira null. */
const opt = (max: number) => z.string().trim().max(max, `Máximo de ${max} caracteres`).optional().transform((v) => v || null);
const optUuid = z.union([z.literal(""), z.uuid("Seleção inválida")]).optional().transform((v) => v || null);

const phone = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? onlyDigits(v) : ""))
  .refine((v) => v === "" || (v.length >= 10 && v.length <= 13), "Telefone inválido: informe DDD e número")
  .transform((v) => v || null);

const email = z
  .string()
  .trim()
  .toLowerCase()
  .optional()
  .transform((v) => v || "")
  .refine((v) => v === "" || z.email().safeParse(v).success, "E-mail inválido")
  .transform((v) => v || null);

const cnpj = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? onlyDigits(v) : ""))
  .refine((v) => v === "" || isValidCnpj(v), "CNPJ inválido")
  .transform((v) => v || null);

const cpf = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? onlyDigits(v) : ""))
  .refine((v) => v === "" || isValidCpf(v), "CPF inválido")
  .transform((v) => v || null);

/** Valor em reais aceitando "1.234,56" ou "1234.56". Vazio = 0. */
export const moneyOrZero = z
  .string()
  .trim()
  .optional()
  .transform((v) => {
    if (!v) return 0;
    const normalized = v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v;
    return Number(normalized.replace(/[^\d.-]/g, ""));
  })
  .pipe(z.number({ message: "Valor inválido" }).min(0, "O valor não pode ser negativo").max(999_999_999, "Valor muito alto"));

const checkbox = z.union([z.literal("on"), z.literal("true"), z.literal("")]).optional().transform((v) => v === "on" || v === "true");

export const COMPANY_STATUS = { prospect: "Prospect", cliente: "Cliente", inativo: "Inativo", ex_cliente: "Ex-cliente" } as const;
export const COMPANY_SIZES = { mei: "MEI", micro: "Microempresa", pequena: "Pequena", media: "Média", grande: "Grande" } as const;
export const LEAD_SOURCES = ["Site (Solicitar orçamento)", "WhatsApp", "Instagram", "Indicação", "Google", "Evento", "Prospecção ativa", "Outro"] as const;

export const companySchema = z.object({
  legalName: z.string().trim().min(2, "Informe a razão social ou o nome da empresa").max(200),
  tradeName: opt(200),
  cnpj,
  stateRegistration: opt(30),
  segment: opt(80),
  size: z.union([z.literal(""), z.enum(Object.keys(COMPANY_SIZES) as [keyof typeof COMPANY_SIZES])]).optional().transform((v) => v || null),
  status: z.enum(Object.keys(COMPANY_STATUS) as [keyof typeof COMPANY_STATUS], { message: "Selecione o status" }),
  classification: z.union([z.literal(""), z.enum(["A", "B", "C"])]).optional().transform((v) => v || null),
  accountOwnerId: optUuid,
  source: opt(80),
  website: opt(200),
  instagram: opt(80),
  zip: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? onlyDigits(v) : ""))
    .refine((v) => v === "" || v.length === 8, "CEP inválido")
    .transform((v) => v || null),
  street: opt(160),
  number: opt(20),
  district: opt(80),
  city: opt(80),
  state: z.union([z.literal(""), z.enum(UFS)]).optional().transform((v) => v || null),
  notes: opt(4000),
});

export const contactSchema = z.object({
  companyId: optUuid,
  fullName: z.string().trim().min(2, "Informe o nome").max(160),
  jobTitle: opt(80),
  phone,
  whatsapp: phone,
  email,
  cpf,
  isPrimary: checkbox,
  isAuthorized: checkbox,
  notes: opt(2000),
});

export const LEAD_STATUS = { novo: "Novo", em_contato: "Em contato", qualificado: "Qualificado", desqualificado: "Desqualificado", convertido: "Convertido" } as const;
export const LEAD_TEMPERATURE = { frio: "Frio", morno: "Morno", quente: "Quente" } as const;
export const PRIORITIES = { baixa: "Baixa", media: "Média", alta: "Alta", urgente: "Urgente" } as const;

export const leadSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome do contato").max(160),
    companyName: opt(200),
    cnpj,
    phone,
    whatsapp: phone,
    email,
    source: opt(80),
    serviceInterestId: optUuid,
    ownerId: optUuid,
    temperature: z.enum(Object.keys(LEAD_TEMPERATURE) as [keyof typeof LEAD_TEMPERATURE]),
    priority: z.enum(Object.keys(PRIORITIES) as [keyof typeof PRIORITIES]),
    status: z.enum(["novo", "em_contato", "qualificado", "desqualificado"]).optional().default("novo"),
    notes: opt(4000),
  })
  .refine((d) => d.phone || d.whatsapp || d.email, { path: ["whatsapp"], message: "Informe pelo menos um contato: WhatsApp, telefone ou e-mail" });

export const convertLeadSchema = z.object({
  id: z.uuid(),
  createOpportunity: checkbox,
  opportunityTitle: opt(200),
  amount: moneyOrZero,
  recurring: moneyOrZero,
});

export const opportunitySchema = z.object({
  title: z.string().trim().min(2, "Informe o título da negociação").max(200),
  companyId: z.uuid("Selecione a empresa"),
  contactId: optUuid,
  stageId: z.uuid("Selecione a etapa"),
  ownerId: optUuid,
  amount: moneyOrZero,
  recurringAmount: moneyOrZero,
  expectedCloseDate: z.union([z.literal(""), z.iso.date("Data inválida")]).optional().transform((v) => v || null),
  notes: opt(4000),
});

export const BILLING_TYPES = { mensal: "Mensal (fee)", unico: "Projeto (valor único)", hora: "Por hora" } as const;
export const TESE_SERVICES = ["Presença", "Performance", "Direção", "Growth", "Audiovisual"] as const;

export const serviceSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do serviço").max(120),
  category: opt(80),
  description: opt(2000),
  billingType: z.enum(Object.keys(BILLING_TYPES) as [keyof typeof BILLING_TYPES], { message: "Selecione a forma de cobrança" }),
  price: moneyOrZero,
  cost: moneyOrZero,
  isActive: z.enum(["true", "false"]).optional().default("true").transform((v) => v === "true"),
});

export const proposalSchema = z.object({
  title: z.string().trim().min(2, "Informe o título da proposta").max(200),
  companyId: z.uuid("Selecione a empresa"),
  opportunityId: optUuid,
  validUntil: z.union([z.literal(""), z.iso.date("Data inválida")]).optional().transform((v) => v || null),
  contractMonths: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 60), "Informe de 1 a 60 meses"),
  conditions: opt(4000),
  notes: opt(4000),
});

export const proposalItemSchema = z.object({
  serviceId: optUuid,
  description: z.string().trim().min(2, "Descreva o item").max(300),
  billingType: z.enum(["mensal", "unico"]),
  quantity: z
    .string()
    .trim()
    .transform((v) => Number(v.replace(",", ".")))
    .pipe(z.number({ message: "Quantidade inválida" }).positive("Quantidade deve ser maior que zero").max(10000)),
  unitPrice: moneyOrZero,
  discount: moneyOrZero,
});

export const PROPOSAL_STATUS = { rascunho: "Rascunho", enviada: "Enviada", aceita: "Aceita", recusada: "Recusada", expirada: "Expirada" } as const;
export const PROPOSAL_STATUS_VARIANT = { rascunho: "neutral", enviada: "brand", aceita: "success", recusada: "outline", expirada: "warning" } as const;

export const saleSchema = z
  .object({
    companyId: z.uuid("Selecione a empresa"),
    opportunityId: optUuid,
    proposalId: optUuid,
    sellerId: optUuid,
    oneTime: moneyOrZero,
    recurring: moneyOrZero,
    soldAt: z.iso.date("Data inválida"),
    contractMonths: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? Number(v) : null))
      .refine((v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 60), "Informe de 1 a 60 meses"),
    description: opt(200),
    notes: opt(2000),
  })
  .refine((d) => d.oneTime + d.recurring > 0, { path: ["oneTime"], message: "Informe o valor do projeto, o fee mensal ou os dois" });

export const CONTRACT_STATUS = { rascunho: "Rascunho", ativo: "Ativo", suspenso: "Suspenso", encerrado: "Encerrado", cancelado: "Cancelado" } as const;

export const contractSchema = z
  .object({
    companyId: z.uuid("Selecione a empresa"),
    title: z.string().trim().min(2, "Informe o objeto do contrato").max(200),
    number: opt(40),
    status: z.enum(Object.keys(CONTRACT_STATUS) as [keyof typeof CONTRACT_STATUS]),
    startDate: z.union([z.literal(""), z.iso.date("Data inválida")]).optional().transform((v) => v || null),
    endDate: z.union([z.literal(""), z.iso.date("Data inválida")]).optional().transform((v) => v || null),
    renewalDate: z.union([z.literal(""), z.iso.date("Data inválida")]).optional().transform((v) => v || null),
    monthlyValue: moneyOrZero,
    totalValue: moneyOrZero,
  })
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, { path: ["endDate"], message: "O fim deve ser depois do início" });

export const INTERACTION_TYPES = { whatsapp: "WhatsApp", ligacao: "Ligação", reuniao: "Reunião", email: "E-mail", visita: "Visita", nota: "Anotação" } as const;

export const interactionSchema = z
  .object({
    companyId: optUuid,
    leadId: optUuid,
    opportunityId: optUuid,
    contactId: optUuid,
    type: z.enum(Object.keys(INTERACTION_TYPES) as [keyof typeof INTERACTION_TYPES], { message: "Selecione o tipo" }),
    summary: z.string().trim().min(2, "Descreva o que aconteceu").max(4000),
    // datetime-local não tem fuso: a TESE opera em Fortaleza (UTC-3, sem horário de verão).
    occurredAt: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? `${v}:00-03:00` : v) : new Date()))
      .refine((d) => !Number.isNaN(d.getTime()), "Data inválida")
      .transform((d) => d.toISOString()),
  })
  .refine((d) => d.companyId || d.leadId, { path: ["summary"], message: "Registro sem vínculo" });
