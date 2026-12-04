import { expect, test } from "@playwright/test";
import fs from "node:fs";

/** Marca por organização (whitelabel) e funil editável. Restaura a identidade padrão no fim. */
const SHOTS = process.env.E2E_SCREENSHOTS_DIR;
const ADMIN = { email: "admin@somostese.test", password: "SenhaForte2026" };

test.describe.serial("Whitelabel e funil", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(ADMIN.email);
    await page.getByLabel("Senha").fill(ADMIN.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(/\/dashboard/);
  });

  test("marca própria: valida cor e arquivo, aplica no sistema e no login", async ({ page, browser }) => {
    await page.goto("/settings/brand");
    await page.getByLabel("Usar cores próprias").check();
    await page.getByLabel("Cor principal", { exact: true }).fill("#ffee88");
    await expect(page.getByText("Cor muito clara: o texto branco").first()).toBeVisible();
    await page.getByLabel("Cor principal", { exact: true }).fill("#145ac8");
    await page.getByLabel("Cor do menu lateral", { exact: true }).fill("#0b1f3a");
    await page.getByLabel("Nome do sistema").fill("Agência Azul CRM");
    await page.getByLabel("Logo para fundo claro").setInputFiles("tests/e2e/fixtures/falso.png");
    await page.getByRole("button", { name: "Salvar marca" }).click();
    await expect(page.getByText("Envie PNG, JPG ou WebP")).toBeVisible();
    await page.getByLabel("Logo para fundo claro").setInputFiles("tests/e2e/fixtures/logo-teste.png");
    await page.getByRole("button", { name: "Salvar marca" }).click();
    await expect(page.getByText("Marca salva.")).toBeVisible({ timeout: 30000 });
    await page.reload();
    await expect(page).toHaveTitle(/Agência Azul CRM/);
    const primary = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--brand-orange").trim());
    expect(primary).toBe("#145ac8");
    await expect(page.locator("aside img[alt='SOMOSTESE']").first()).toHaveAttribute("src", /branding/);
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/wl-01-marca.png`, fullPage: true }); }
    const anon = await browser.newPage();
    await anon.goto("/login");
    await expect(anon).toHaveTitle(/Agência Azul CRM/);
    await expect(anon.locator("main img").first()).toHaveAttribute("src", /branding/);
    if (SHOTS) await anon.screenshot({ path: `${SHOTS}/wl-02-login.png` });
    await anon.close();
    await page.getByRole("button", { name: "Voltar para a identidade padrão" }).click();
    await expect(page.getByRole("button", { name: "Voltar para a identidade padrão" })).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Usando a identidade padrão SOMOSTESE.")).toBeVisible();
  });

  test("funil editável: cria, reordena e remove etapa", async ({ page }) => {
    const name = `Reunião ${Date.now().toString().slice(-5)}`;
    await page.goto("/settings/pipeline");
    await page.getByLabel("Nova etapa").fill(name);
    await page.getByLabel("Probabilidade", { exact: true }).fill("70");
    await page.getByRole("button", { name: "Adicionar" }).click();
    const row = page.locator("li", { has: page.locator(`input[value='${name}']`) });
    await expect(row).toBeVisible();
    await expect(row.getByRole("button", { name: `Descer ${name}` })).toBeDisabled();
    await row.getByRole("button", { name: `Subir ${name}` }).click();
    await expect(page.getByRole("button", { name: `Descer ${name}` })).toBeEnabled();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/wl-03-funil.png`, fullPage: true });
    await page.goto("/opportunities");
    await expect(page.locator(`section[aria-label='${name}']`)).toBeVisible();
    await page.goto("/settings/pipeline");
    await page.locator("li", { has: page.locator(`input[value='${name}']`) }).getByRole("button", { name: `Excluir ${name}` }).click();
    await page.getByRole("button", { name: "Excluir", exact: true }).click();
    await expect(page.locator(`input[value='${name}']`)).toHaveCount(0);
  });
});
