import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

/**
 * Fluxo comercial completo da Fase 2 (roda depois da Fase 1, com o admin já criado):
 * empresa → contato → lead convertido → funil → proposta com fee e projeto → venda → contrato → cancelamento.
 */
const SHOTS = process.env.E2E_SCREENSHOTS_DIR;
const ADMIN = { email: "admin@somostese.test", password: "SenhaForte2026" };
const RUN = Date.now().toString().slice(-6);
const CO = `Clínica Aurora ${RUN}`;

async function shot(page: Page, name: string, fullPage = true) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });
}

test.describe.serial("Fase 2 — Comercial", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(ADMIN.email);
    await page.getByLabel("Senha").fill(ADMIN.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(/\/dashboard/);
  });

  test("cadastra empresa com validação de CNPJ e contato principal", async ({ page }) => {
    await page.goto("/companies/new");
    await page.getByRole("button", { name: /Cadastrar empresa/ }).click();
    await expect(page.getByText("Informe a razão social ou o nome da empresa")).toBeVisible();
    await page.getByLabel("Razão social ou nome *").fill(`${CO} Ltda`);
    await page.getByLabel("Nome fantasia").fill(CO);
    await page.getByLabel("CNPJ").fill("11.111.111/1111-11");
    await page.getByRole("button", { name: /Cadastrar empresa/ }).click();
    await expect(page.getByText("CNPJ inválido")).toBeVisible();
    await page.getByLabel("CNPJ").fill("");
    await page.getByLabel("Segmento").fill("Saúde");
    await page.getByRole("button", { name: /Cadastrar empresa/ }).click();
    await expect(page.getByText("Empresa cadastrada.")).toBeVisible();
    await page.getByRole("button", { name: "Adicionar contato" }).click();
    await page.getByLabel("Nome *").fill("Dra. Marina Souza");
    await page.getByLabel("WhatsApp").fill("(85) 99876-5432");
    await page.getByLabel("Contato principal").check();
    await page.getByRole("button", { name: "Adicionar contato" }).click();
    await expect(page.getByText("Dra. Marina Souza")).toBeVisible();
    await shot(page, "f2-01-empresa");
  });

  test("lead é qualificado e convertido em negociação", async ({ page }) => {
    await page.goto("/leads/new");
    await page.getByLabel("Nome do contato *").fill(`Pedro Lead ${RUN}`);
    await page.getByRole("button", { name: "Cadastrar lead" }).click();
    await expect(page.getByText("Informe pelo menos um contato")).toBeVisible();
    await page.getByLabel("Empresa").fill(`Padaria Sol ${RUN}`);
    await page.getByLabel("WhatsApp").fill("85988887777");
    await page.getByRole("button", { name: "Cadastrar lead" }).click();
    await expect(page.getByText("Lead cadastrado.")).toBeVisible();
    await page.getByRole("button", { name: /Converter/ }).click();
    await expect(page).toHaveURL(/\/companies\//);
    await expect(page.getByRole("heading", { name: new RegExp(`Padaria Sol ${RUN}`) })).toBeVisible();
  });

  test("cria negociação e move no kanban", async ({ page }) => {
    await page.goto("/opportunities/new");
    await page.getByLabel("Título da negociação *").fill(`Performance ${RUN}`);
    await page.getByLabel("Empresa *").selectOption({ label: CO + ` (${CO} Ltda)` });
    await page.getByLabel("Contato").selectOption({ label: "Dra. Marina Souza" });
    await page.getByLabel("Fee mensal previsto (R$)").fill("3.500,00");
    await page.getByRole("button", { name: "Criar negociação" }).click();
    await expect(page.getByText("Negociação criada no funil.")).toBeVisible();
    const card = page.locator("li", { hasText: `Performance ${RUN}` });
    // Arrasta o card até a coluna Diagnóstico, como no Pipedrive.
    const from = await card.boundingBox();
    const to = await page.locator("section[aria-label='Diagnóstico']").boundingBox();
    await page.mouse.move(from!.x + from!.width / 2, from!.y + 40);
    await page.mouse.down();
    await page.mouse.move(from!.x + from!.width / 2 + 20, from!.y + 60, { steps: 5 });
    await page.mouse.move(to!.x + to!.width / 2, to!.y + 80, { steps: 15 });
    await page.mouse.up();
    await expect(page.locator("section[aria-label='Diagnóstico']").getByText(`Performance ${RUN}`)).toBeVisible();
    await page.reload();
    await expect(page.locator("section[aria-label='Diagnóstico']").getByText(`Performance ${RUN}`)).toBeVisible();
    await shot(page, "f2-02-funil", false);
  });

  test("proposta com fee mensal e projeto, versão de impressão", async ({ page }) => {
    await page.goto("/opportunities");
    await page.getByRole("link", { name: `Performance ${RUN}` }).click();
    await page.getByRole("link", { name: "Nova proposta" }).click();
    await page.getByLabel("Prazo do contrato (meses)").fill("12");
    await page.getByLabel("Condições comerciais").fill("Pagamento todo dia 10 por boleto.");
    await page.getByRole("button", { name: "Criar e adicionar itens" }).click();
    await expect(page.getByText("Proposta criada.")).toBeVisible();
    await page.getByLabel("Descrição *").fill("Gestão de tráfego (Performance)");
    await page.getByLabel("Valor/mês (R$)").fill("3500");
    await page.getByRole("button", { name: "Adicionar", exact: true }).click();
    await expect(page.getByText("Item adicionado.")).toBeVisible();
    await page.getByLabel("Descrição *").fill("Ensaio audiovisual");
    await page.getByLabel("Cobrança").selectOption("unico");
    await page.getByLabel("Valor (R$)").fill("2.000,00");
    await page.getByLabel("Desconto (R$)").fill("200");
    await page.getByRole("button", { name: "Adicionar", exact: true }).click();
    await expect(page.getByRole("cell", { name: "Ensaio audiovisual", exact: true })).toBeVisible();
    await expect(page.getByText("R$ 1.800,00").first()).toBeVisible();
    await expect(page.getByText("R$ 43.800,00")).toBeVisible();
    await page.getByRole("button", { name: "Marcar como enviada" }).click();
    await expect(page.getByText("Enviada", { exact: true }).first()).toBeVisible();
    await shot(page, "f2-03-proposta");
    const url = page.url().replace(/.*\/proposals\//, "/imprimir/proposta/").split("?")[0];
    await page.goto(url);
    await expect(page.getByText("Investimento mensal")).toBeVisible();
    await shot(page, "f2-04-proposta-impressao");
  });

  test("registra venda pela proposta: cliente, contrato e MRR", async ({ page }) => {
    await page.goto("/proposals");
    await page.getByRole("link", { name: new RegExp(`Performance ${RUN}`) }).click();
    await page.getByRole("link", { name: /registrar venda/ }).click();
    await expect(page.getByLabel("Fee mensal (R$)")).toHaveValue("3500,00");
    await expect(page.getByLabel("Projeto / valor único (R$)")).toHaveValue("1800,00");
    await shot(page, "f2-05-venda");
    await page.getByRole("button", { name: "Registrar venda" }).click();
    await expect(page.getByText("Venda registrada")).toBeVisible();
    await expect(page.getByText("Cliente", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("R$ 3.500,00").first()).toBeVisible();
    await shot(page, "f2-06-cliente");
    await page.goto("/contracts");
    await page.getByRole("link", { name: new RegExp(`Performance ${RUN}`) }).first().click();
    await expect(page.getByText("Ativo").first()).toBeVisible();
    await page.goto("/opportunities?tab=ganha");
    await expect(page.getByRole("link", { name: `Performance ${RUN}` })).toBeVisible();
  });

  test("cancelar venda cancela contrato", async ({ page }) => {
    await page.goto(`/sales?q=${encodeURIComponent(CO)}`);
    await page.getByRole("button", { name: "Cancelar" }).click();
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect(page.getByText("Informe o motivo do cancelamento")).toBeVisible();
    await page.getByLabel("Motivo do cancelamento").fill("Teste automatizado");
    await page.getByRole("button", { name: "Confirmar" }).click();
    await expect(page.getByText("Cancelada").first()).toBeVisible();
    await page.goto("/contracts?status=cancelado");
    await expect(page.getByRole("link", { name: new RegExp(`Performance ${RUN}`) })).toBeVisible();
  });
});
