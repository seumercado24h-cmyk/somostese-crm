import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

/**
 * Fluxo de ponta a ponta da Fase 1 contra um Supabase real (local ou homologação).
 * Requer banco vazio (supabase db reset) e SETUP_TOKEN igual ao do servidor.
 */
const SHOTS = process.env.E2E_SCREENSHOTS_DIR;
const ADMIN = { name: "Rodrigo Administrador", email: "admin@somostese.test", password: "SenhaForte2026" };
const SELLER = { name: "Vendedora Teste", email: "comercial@somostese.test", password: "OutraSenha2026" };
const SETUP_TOKEN = process.env.SETUP_TOKEN ?? "instalacao-local";

async function shot(page: Page, name: string, fullPage = false) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });
}

async function login(page: Page, email: string, password: string, { expectSuccess = true } = {}) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  if (expectSuccess) await page.waitForURL(/\/dashboard/);
}

test.describe.serial("Fase 1", () => {
  test("instalação inicial valida dados e cria o administrador", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/setup/);
    await page.getByRole("button", { name: "Criar organização" }).click();
    await expect(page.getByText("Informe seu nome completo")).toBeVisible();
    await expect(page.getByText("A senha deve ter pelo menos 10 caracteres")).toBeVisible();

    await page.getByLabel("Seu nome completo").fill(ADMIN.name);
    await page.getByLabel("E-mail do administrador").fill(ADMIN.email);
    await page.getByLabel("Senha", { exact: true }).fill(ADMIN.password);
    await page.getByLabel("Confirmar senha").fill(ADMIN.password);
    await page.getByLabel("Código de instalação").fill("errado");
    await page.getByRole("button", { name: "Criar organização" }).click();
    await expect(page.getByText("Código de instalação inválido")).toBeVisible();

    await page.getByLabel("Senha", { exact: true }).fill(ADMIN.password);
    await page.getByLabel("Confirmar senha").fill(ADMIN.password);
    await page.getByLabel("Código de instalação").fill(SETUP_TOKEN);
    await page.getByRole("button", { name: "Criar organização" }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  });

  test("setup fica indisponível depois da instalação", async ({ page }) => {
    await page.goto("/setup");
    await expect(page).toHaveURL(/\/login/);
  });

  test("login recusa senha errada e mostra erro", async ({ page }) => {
    await login(page, ADMIN.email, "SenhaErrada123", { expectSuccess: false });
    await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    await page.getByLabel("E-mail").fill("");
    await page.getByLabel("Senha").fill("");
    await shot(page, "01-login");
  });

  test("dashboard, sidebar e navegação por rotas próprias", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText("Receita total", { exact: true })).toBeVisible();
    await expect(page.getByText("Ranking da equipe", { exact: true })).toBeVisible();
    await expect(page.getByText("Gestão operacional", { exact: true })).toBeVisible();

    // Filtro de período altera a URL e recalcula
    await page.getByRole("button", { name: "Ano" }).click();
    await expect(page).toHaveURL(/periodo=year/);
    await page.getByLabel("Agrupar por").selectOption("quarter");
    await expect(page).toHaveURL(/agrupar=quarter/);

    const sidebar = page.getByRole("complementary").getByRole("navigation", { name: "Menu principal" });
    const links = await sidebar.getByRole("link").all();
    expect(links.length).toBeGreaterThanOrEqual(24);
    for (const [href, label] of [["/leads", "Leads"], ["/opportunities", "Funil comercial"], ["/tickets", "Tickets"], ["/finance", "Financeiro"], ["/settings", "Configurações"]]) {
      await sidebar.getByRole("link", { name: label, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      await expect(page.getByRole("heading", { level: 1, name: label })).toBeVisible();
      await expect(sidebar.getByRole("link", { name: label, exact: true })).toHaveAttribute("aria-current", "page");
    }
  });

  test("busca global e notificações respondem", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.getByLabel("Pesquisar no CRM").fill("inexistente");
    await page.getByLabel("Pesquisar no CRM").press("Enter");
    await expect(page).toHaveURL(/\/search\?q=inexistente/);
    await expect(page.getByText("Nenhum resultado")).toBeVisible();
    await page.getByRole("link", { name: /Notificações/ }).click();
    await expect(page.getByText("Nenhuma notificação")).toBeVisible();
  });

  test("admin cadastra meta e ela aparece no dashboard", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/settings/goals");
    await page.getByLabel("Valor da meta").fill("abc");
    await page.getByRole("button", { name: "Cadastrar meta" }).click();
    await expect(page.getByText("Valor inválido")).toBeVisible();
    await page.getByLabel("Valor da meta").fill("60.000,00");
    await page.getByRole("button", { name: "Cadastrar meta" }).click();
    await expect(page.getByRole("cell", { name: "R$ 60.000,00" })).toBeVisible();
    await page.goto("/dashboard");
    await expect(page.getByText("de R$ 60.000,00")).toBeVisible();
  });

  test("admin cria usuário comercial com validação", async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/settings/users");
    await page.getByRole("button", { name: "Criar usuário" }).click();
    await expect(page.getByText("Selecione o perfil de acesso")).toBeVisible();
    await page.getByLabel("Nome completo").fill(SELLER.name);
    await page.getByLabel("E-mail").fill(SELLER.email);
    await page.getByLabel("Perfil de acesso").selectOption("comercial");
    await page.getByLabel("Senha inicial").fill(SELLER.password);
    await page.getByRole("button", { name: "Criar usuário" }).click();
    await expect(page.getByText(SELLER.email)).toBeVisible();
  });

  test("perfil comercial só vê módulos permitidos e o backend bloqueia o resto", async ({ page }) => {
    await login(page, SELLER.email, SELLER.password);
    await expect(page).toHaveURL(/\/dashboard/);
    const nav = page.getByRole("complementary").getByRole("navigation", { name: "Menu principal" });
    await expect(nav.getByRole("link", { name: "Leads", exact: true })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Financeiro", exact: true })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Configurações", exact: true })).toHaveCount(0);
    for (const path of ["/finance", "/settings", "/settings/audit"]) {
      await page.goto(path);
      await expect(page.getByText("Você não tem acesso a este módulo")).toBeVisible();
    }
    // Pode ver os colegas, mas não pode criar nem alterar usuários.
    await page.goto("/settings/users");
    await expect(page.getByText("Colaboradores", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Criar usuário" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Salvar" })).toHaveCount(0);
  });

  test("sair encerra a sessão", async ({ page }) => {
    await login(page, SELLER.email, SELLER.password);
    await page.getByRole("button", { name: "Menu do usuário" }).click();
    await page.getByRole("menuitem", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
  });

  test("layout mobile com barra inferior e menu lateral", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "pt-BR" });
    const page = await ctx.newPage();
    await login(page, ADMIN.email, ADMIN.password);
    await expect(page).toHaveURL(/\/dashboard/);
    const bottom = page.getByRole("navigation", { name: "Navegação rápida" });
    await expect(bottom).toBeVisible();
    // Sem rolagem horizontal: a viewport de layout não pode ser ampliada além de 390 px.
    const widths = await page.evaluate(() => ({ inner: window.innerWidth, scroll: document.documentElement.scrollWidth }));
    expect(widths.inner).toBe(390);
    expect(widths.scroll).toBeLessThanOrEqual(390);
    await bottom.getByRole("button", { name: "Menu" }).click();
    await expect(page.getByRole("dialog").getByRole("link", { name: "Customer Success" })).toBeVisible();
    await page.getByRole("dialog").getByRole("link", { name: "Tarefas" }).click();
    await expect(page).toHaveURL(/\/tasks$/);
    await ctx.close();
  });
});
