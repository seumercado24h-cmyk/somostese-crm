import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

/** Fase 4: Customer Success com Health Score real, jornada, feedback, risco e carteira. */
const SHOTS = process.env.E2E_SCREENSHOTS_DIR;
const ADMIN = { email: "admin@somostese.test", password: "SenhaForte2026" };
const RUN = Date.now().toString().slice(-6);
const CO = `Café Norte ${RUN}`;

async function shot(page: Page, name: string, fullPage = true) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });
}

async function openClient(page: Page) {
  await page.goto(`/customer-success?q=${encodeURIComponent(CO)}`);
  await page.getByRole("link", { name: CO }).click();
  await expect(page.getByRole("heading", { name: CO })).toBeVisible();
}

test.describe.serial("Fase 4 — Customer Success", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(ADMIN.email);
    await page.getByLabel("Senha").fill(ADMIN.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(/\/dashboard/);
  });

  test("novo cliente entra na jornada de boas-vindas com nota calculada", async ({ page }) => {
    await page.goto("/companies/new");
    await page.getByLabel("Razão social ou nome *").fill(CO);
    await page.getByLabel("Status *").selectOption("cliente");
    await page.getByRole("button", { name: /Cadastrar empresa/ }).click();
    await expect(page.getByText("Empresa cadastrada.")).toBeVisible();
    await page.goto(`/customer-success?q=${encodeURIComponent(CO)}`);
    const row = page.locator("tr", { hasText: CO });
    await expect(row.getByText("Boas-vindas")).toBeVisible();
    await expect(row.getByText("Nunca")).toBeVisible();
    await expect(row.getByText(/Saudável|Atenção|Risco/)).toBeVisible();
    await shot(page, "f4-01-painel");
    await openClient(page);
    await expect(page.getByText("Frequência de contato")).toBeVisible();
    await expect(page.getByText("Nenhum contato registrado")).toBeVisible();
  });

  test("feedback exige nota e motivo da insatisfação", async ({ page }) => {
    await openClient(page);
    await page.getByLabel("Tipo").selectOption("feedback");
    await page.getByLabel("Resumo *").fill("Reunião mensal de resultados");
    await page.getByRole("button", { name: "Registrar feedback" }).click();
    await expect(page.getByText("Informe a nota do cliente")).toBeVisible();
    await expect(page.getByLabel("Tipo")).toHaveValue("feedback");
    await page.getByLabel("Nota do cliente (1 a 5)").selectOption("2");
    await page.getByRole("button", { name: "Registrar feedback" }).click();
    await expect(page.getByText("Informe o motivo da insatisfação")).toBeVisible();
    await page.getByLabel("Motivo da insatisfação").selectOption("Prazo de entrega");
    await page.getByRole("button", { name: "Registrar feedback" }).click();
    await expect(page.getByText("Registrado.")).toBeVisible();
    await page.getByText(/^Histórico \(/).click();
    await expect(page.getByText("Reunião mensal de resultados · nota 2/5")).toBeVisible();
    await expect(page.getByText("Motivo: Prazo de entrega")).toBeVisible();
    await expect(page.getByText("1 reclamação(ões) ou avaliação(ões) ruins")).toBeVisible();
  });

  test("alerta de risco derruba a nota até ser concluído", async ({ page }) => {
    await openClient(page);
    await page.getByLabel("Tipo").selectOption("risco");
    await page.getByLabel("Resumo *").fill(`Pediu para rever o contrato ${RUN}`);
    await page.getByRole("button", { name: "Registrar ação" }).click();
    await expect(page.getByText("Registrado.")).toBeVisible();
    await expect(page.getByText("1 alerta(s) de risco em aberto")).toBeVisible();
    await shot(page, "f4-02-cliente");
    const card = page.locator("div.grid", { hasText: `Pediu para rever o contrato ${RUN}` }).last();
    await card.getByLabel("Status").selectOption("concluida");
    await card.getByRole("button", { name: "Atualizar" }).click();
    await expect(page.getByText("Nenhum alerta de risco aberto")).toBeVisible();
    await expect(page.getByText("Nada pendente para este cliente.")).toBeVisible();
  });

  test("avança a jornada, marca estratégico e gera tarefa preventiva", async ({ page }) => {
    await openClient(page);
    await page.getByLabel(/Como foi a etapa "Boas-vindas"/).fill("Kickoff feito com o sócio.");
    await page.getByRole("button", { name: 'Concluir etapa e iniciar "Implantação"' }).click();
    await expect(page.getByText("Etapa concluída. A próxima já está em andamento.")).toBeVisible();
    await expect(page.getByLabel(/Como foi a etapa "Implantação"/)).toBeVisible();
    await page.getByRole("button", { name: "Marcar como estratégico" }).click();
    await expect(page.getByRole("button", { name: "Remover de estratégicos" })).toBeVisible();
    await page.getByRole("button", { name: "Gerar tarefa preventiva" }).click();
    await expect(page.getByText("Contato preventivo agendado como tarefa")).toBeVisible();
    await page.goto(`/tasks?q=${encodeURIComponent(CO)}`);
    await expect(page.getByText(`Contato preventivo com ${CO}`).first()).toBeVisible();
    await page.goto("/customer-success?flag=estrategicos");
    await expect(page.getByRole("link", { name: CO })).toBeVisible();
  });

  test("carteira mostra o cliente que precisa de atenção", async ({ page }) => {
    await page.goto("/portfolio");
    await expect(page.locator("#conteudo").getByRole("heading", { name: "Carteira" })).toBeVisible();
    const row = page.locator("tr", { hasText: CO });
    await expect(row.getByText("Nunca teve contato registrado")).toBeVisible();
    await shot(page, "f4-03-carteira");
  });
});
