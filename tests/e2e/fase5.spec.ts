import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

/** Fase 5: automações (regras, rodízio, histórico) — relatórios e IA entram nos blocos seguintes. */
const SHOTS = process.env.E2E_SCREENSHOTS_DIR;
const ADMIN = { email: "admin@somostese.test", password: "SenhaForte2026" };
const RUN = Date.now().toString().slice(-6);

async function shot(page: Page, name: string, fullPage = true) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });
}

test.describe.serial("Fase 5 — Automações", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(ADMIN.email);
    await page.getByLabel("Senha").fill(ADMIN.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(/\/dashboard/);
  });

  test("lista as 10 regras e valida os parâmetros", async ({ page }) => {
    await page.goto("/automations");
    await expect(page.locator("form[aria-label]")).toHaveCount(10);
    const rule = page.getByRole("form", { name: "Lead sem contato: gerar alerta" });
    await rule.getByLabel("Alertar depois de").fill("0");
    await rule.getByRole("button", { name: "Salvar" }).click();
    await expect(rule.getByText("Mínimo 1")).toBeVisible();
    await rule.getByLabel("Alertar depois de").fill("24");
    await rule.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Regra ligada e salva.").first()).toBeVisible();
    await rule.getByLabel("Ligada", { exact: true }).uncheck();
    await rule.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Regra desligada.").first()).toBeVisible();
    await page.reload();
    await expect(rule.getByLabel("Desligada", { exact: true })).not.toBeChecked();
    await rule.getByLabel("Desligada", { exact: true }).check();
    await rule.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Regra ligada e salva.").first()).toBeVisible();
  });

  test("lead novo é distribuído em rodízio e fica no histórico", async ({ page }) => {
    await page.goto("/leads/new");
    await expect(page.getByLabel("Responsável")).toHaveValue("auto");
    await page.getByLabel("Nome do contato *").fill(`Lead Rodízio ${RUN}`);
    await page.getByLabel("WhatsApp").fill("85988880000");
    await page.getByRole("button", { name: "Cadastrar lead" }).click();
    await expect(page.getByText("Lead cadastrado.")).toBeVisible();
    await page.goto("/automations");
    const row = page.locator("tr", { hasText: `Lead Rodízio ${RUN}` });
    await expect(row.getByText("responsável definido")).toBeVisible();
    await expect(row.getByText("Sucesso")).toBeVisible();
  });

  test("executar agora roda as regras agendadas", async ({ page }) => {
    await page.goto("/automations");
    await page.getByRole("button", { name: "Executar agora" }).click();
    await expect(page.getByText(/Rodada concluída/)).toBeVisible();
    await shot(page, "f5-01-automacoes");
  });

  test("expansão registrada avisa o responsável comercial", async ({ page }) => {
    const co = `Padaria Expansão ${RUN}`;
    await page.goto("/companies/new");
    await page.getByLabel("Razão social ou nome *").fill(co);
    await page.getByLabel("Status *").selectOption("cliente");
    await page.getByRole("button", { name: /Cadastrar empresa/ }).click();
    await expect(page.getByText("Empresa cadastrada.")).toBeVisible();
    await page.goto(`/customer-success?q=${encodeURIComponent(co)}`);
    await page.getByRole("link", { name: co }).click();
    await page.getByLabel("Tipo").selectOption("expansao");
    await page.getByLabel("Resumo *").fill("Incluir audiovisual no fee");
    await page.getByRole("button", { name: "Registrar ação" }).click();
    await expect(page.getByText("Registrado.")).toBeVisible();
    await page.goto("/automations");
    const row = page.locator("tr", { hasText: co }).filter({ hasText: "Oportunidade de expansão" });
    await expect(row.first()).toBeVisible();
    await page.goto("/notifications");
    await expect(page.getByText(`Oportunidade de expansão: ${co}`)).toBeVisible();
  });

  test("relatórios com filtros, comparação e exportação", async ({ page }) => {
    await page.goto("/reports?periodo=year");
    await expect(page.getByText("Total vendido").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Vendas por vendedor" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Desempenho e produtividade da equipe" })).toBeVisible();
    await expect(page.getByText(/vs\. anterior|hoje/).first()).toBeVisible();
    await shot(page, "f5-02-relatorios");
    await page.getByLabel("Colaborador").selectOption({ label: "Vendedora Teste" });
    await page.getByRole("button", { name: "Filtrar" }).click();
    await expect(page).toHaveURL(/colaborador=/);
    await expect(page).toHaveURL(/periodo=year/);
    const [xlsx] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Excel" }).click()]);
    expect(xlsx.suggestedFilename()).toMatch(/\.xlsx$/);
    await page.goto("/reports?periodo=year");
    const [csv] = await Promise.all([page.waitForEvent("download"), page.locator("#equipe").getByRole("link", { name: "CSV" }).click()]);
    expect(csv.suggestedFilename()).toMatch(/relatorio-equipe-.*\.csv$/);
    const text = fs.readFileSync((await csv.path())!, "utf8");
    expect(text).toContain("Colaborador;Leads;Vendas");
    await page.goto("/imprimir/relatorio?periodo=year");
    await expect(page.getByText("Relatório gerencial")).toBeVisible();
  });

  test("IA mostra o estado de configuração e não finge resultados", async ({ page }) => {
    await page.goto("/ai");
    await expect(page.locator("#conteudo").getByRole("heading", { name: "Inteligência artificial" })).toBeVisible();
    if (!process.env.E2E_AI_CONFIGURED) {
      await expect(page.getByText("IA não configurada")).toBeVisible();
      await expect(page.getByRole("button", { name: "Analisar" })).toBeDisabled();
    } else {
      await page.getByRole("button", { name: "Analisar" }).click();
      await expect(page.getByText("Selecione: cliente.")).toBeVisible();
      await page.getByLabel("Cliente").selectOption({ index: 1 });
      await page.getByRole("button", { name: "Analisar" }).click();
      await expect(page.getByText(/chave da IA foi recusada|formato de chave|sem créditos|Não foi possível falar|permissão para este modelo/).or(page.getByLabel("Resultado da análise"))).toBeVisible({ timeout: 60_000 });
      // Toda análise, inclusive a que falhou, entra no histórico.
      await page.reload();
      await expect(page.getByRole("group").filter({ hasText: "Resumo do cliente" }).first()).toBeVisible();
    }
    await shot(page, "f5-03-ia");
  });
});
