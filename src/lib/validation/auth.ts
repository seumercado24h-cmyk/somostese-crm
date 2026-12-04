import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().min(1, "Informe o e-mail").email("E-mail inválido").max(160);

export const passwordSchema = z
  .string()
  .min(10, "A senha deve ter pelo menos 10 caracteres")
  .max(72, "A senha deve ter no máximo 72 caracteres")
  .regex(/[a-z]/, "Inclua uma letra minúscula")
  .regex(/[A-Z]/, "Inclua uma letra maiúscula")
  .regex(/\d/, "Inclua um número");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Informe a senha").max(72),
});

export const recoverSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "As senhas não conferem" });

export const setupSchema = z
  .object({
    organizationName: z.string().trim().min(2, "Informe o nome da empresa").max(120),
    fullName: z.string().trim().min(2, "Informe seu nome completo").max(120),
    email: emailSchema,
    password: passwordSchema,
    confirm: z.string(),
    setupToken: z.string().min(1, "Informe o código de instalação"),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "As senhas não conferem" });

export const mfaCodeSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, "Digite os 6 dígitos do aplicativo autenticador") });

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "organizacao";
}
