import { describe, expect, it } from "vitest";
import { loginSchema, passwordSchema, setupSchema, slugify } from "@/lib/validation/auth";
import { createUserSchema, goalSchema } from "@/lib/validation/users";

describe("validação", () => {
  it("senha forte", () => {
    expect(passwordSchema.safeParse("fraca").success).toBe(false);
    expect(passwordSchema.safeParse("semnumeroAA").success).toBe(false);
    expect(passwordSchema.safeParse("SenhaForte2026").success).toBe(true);
  });
  it("login normaliza e-mail", () => {
    const r = loginSchema.parse({ email: "  Rodrigo@TESE.com ", password: "x" });
    expect(r.email).toBe("rodrigo@tese.com");
    expect(loginSchema.safeParse({ email: "invalido", password: "x" }).success).toBe(false);
  });
  it("setup exige confirmação igual", () => {
    const base = { organizationName: "TESE", fullName: "Rodrigo", email: "a@b.com", password: "SenhaForte2026", setupToken: "t" };
    expect(setupSchema.safeParse({ ...base, confirm: "outra" }).success).toBe(false);
    expect(setupSchema.safeParse({ ...base, confirm: "SenhaForte2026" }).success).toBe(true);
  });
  it("usuário exige perfil válido", () => {
    const base = { fullName: "Ana", email: "ana@tese.com", password: "SenhaForte2026" };
    expect(createUserSchema.safeParse({ ...base, role: "root" }).success).toBe(false);
    expect(createUserSchema.parse({ ...base, role: "comercial", teamId: "" }).teamId).toBeNull();
  });
  it("meta converte valor brasileiro e valida período", () => {
    const ok = goalSchema.parse({ metric: "receita", periodStart: "2026-12-01", periodEnd: "2026-12-31", target: "50.000,50" });
    expect(ok.target).toBe(50000.5);
    expect(goalSchema.safeParse({ metric: "receita", periodStart: "2026-12-31", periodEnd: "2026-12-01", target: "10" }).success).toBe(false);
    expect(goalSchema.safeParse({ metric: "receita", periodStart: "2026-12-01", periodEnd: "2026-12-31", target: "-5" }).success).toBe(false);
  });
  it("slug", () => {
    expect(slugify("SOMOSTESE Agência")).toBe("somostese-agencia");
  });
});
