import { z } from "zod";
import { emailSchema, passwordSchema } from "./auth";

export const ROLE_KEYS = ["admin", "gestor", "comercial", "atendimento", "customer_success", "financeiro"] as const;

export const createUserSchema = z.object({
  fullName: z.string().trim().min(2, "Informe o nome completo").max(120),
  email: emailSchema,
  role: z.enum(ROLE_KEYS, { message: "Selecione o perfil de acesso" }),
  jobTitle: z.string().trim().max(80).optional().transform((v) => v || null),
  teamId: z.union([z.literal(""), z.uuid("Equipe inválida")]).optional().transform((v) => v || null),
  password: passwordSchema,
});

export const updateMemberSchema = z.object({
  id: z.uuid(),
  role: z.enum(ROLE_KEYS),
  teamId: z.union([z.literal(""), z.uuid()]).optional().transform((v) => v || null),
  isActive: z.enum(["true", "false"]).transform((v) => v === "true"),
});

export const teamSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da equipe").max(80),
  description: z.string().trim().max(240).optional().transform((v) => v || null),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Informe o nome completo").max(120),
  phone: z.string().trim().max(20).regex(/^[\d\s()+-]*$/, "Telefone inválido").optional().transform((v) => v || null),
  jobTitle: z.string().trim().max(80).optional().transform((v) => v || null),
});

const money = z
  .string()
  .trim()
  .transform((v) => Number(v.replace(/\./g, "").replace(",", ".")))
  .pipe(z.number({ message: "Valor inválido" }).positive("O valor deve ser maior que zero").max(999_999_999));

export const goalSchema = z
  .object({
    profileId: z.union([z.literal(""), z.uuid()]).optional().transform((v) => v || null),
    metric: z.enum(["receita", "vendas"]),
    periodStart: z.iso.date("Data inicial inválida"),
    periodEnd: z.iso.date("Data final inválida"),
    target: money,
  })
  .refine((d) => d.periodEnd >= d.periodStart, { path: ["periodEnd"], message: "A data final deve ser posterior à inicial" });
