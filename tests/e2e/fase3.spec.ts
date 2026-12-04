import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

/** Fase 3 (bloco 1): projeto → tarefas → entregas no quadro → aprovação do cliente. */
const SHOTS = process.env.E2E_SCREENSHOTS_DIR;
const ADMIN = { email: "admin@somostese.test", password: "SenhaForte2026" };
const RUN = Date.now().toString().slice(-6);
const CO = `Padaria Sol ${RUN}`;
const PROJECT = `Redes sociais ${RUN}`;
const PIECE = `Carrossel lançamento ${RUN}`;

async function shot(page: Page, name: string, fullPage = true) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });
}
const fortaleza = (offsetDays: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }).format(new Date(Date.now() + offsetDays * 864e5));

test.describe.serial("Fase 3 — Operação", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("E-mail").fill(ADMIN.email);
    await page.getByLabel("Senha").fill(ADMIN.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(/\/dashboard/);
  });

  test("projeto com validação e tarefas do projeto", async ({ page }) => {
    await page.goto("/companies/new");
    await page.getByLabel("Razão social ou nome *").fill(`${CO} Ltda`);
    await page.getByLabel("Nome fantasia").fill(CO);
    await page.getByRole("button", { name: /Cadastrar empresa/ }).click();
    await expect(page.getByText("Empresa cadastrada.")).toBeVisible();
    await page.getByRole("button", { name: "Adicionar contato" }).click();
    await page.getByLabel("Nome *").fill("Carla Mendes");
    await page.getByRole("button", { name: "Adicionar contato" }).click();
    await expect(page.getByText("Carla Mendes")).toBeVisible();

    await page.goto("/projects/new");
    await page.getByRole("button", { name: "Criar projeto" }).click();
    await expect(page.getByText("Informe o nome do projeto")).toBeVisible();
    await expect(page.getByText("Selecione a empresa")).toBeVisible();
    await page.getByLabel("Nome do projeto *").fill(PROJECT);
    await page.getByLabel("Cliente *").selectOption({ label: CO + ` (${CO} Ltda)` });
    await page.getByLabel("Status *").selectOption("em_andamento");
    await page.getByLabel("Início").fill(fortaleza(0));
    await page.getByLabel("Prazo de entrega").fill(fortaleza(-5));
    await page.getByRole("button", { name: "Criar projeto" }).click();
    await expect(page.getByText("O prazo deve ser depois do início")).toBeVisible();
    await page.getByLabel("Prazo de entrega").fill(fortaleza(30));
    await page.getByRole("button", { name: "Criar projeto" }).click();
    await expect(page.getByText("Projeto criado.")).toBeVisible();
    await expect(page.getByRole("heading", { name: new RegExp(PROJECT) })).toBeVisible();

    await page.getByRole("button", { name: "Adicionar" }).click();
    await expect(page.getByText("Descreva a tarefa")).toBeVisible();
    await page.getByLabel("Nova tarefa").fill("Montar calendário editorial");
    await page.getByRole("button", { name: "Adicionar" }).click();
    await expect(page.getByRole("link", { name: "Montar calendário editorial" })).toBeVisible();
    await page.getByLabel("Nova tarefa").fill(`Reunião de alinhamento ${RUN}`);
    await page.getByLabel("Prazo", { exact: true }).fill(fortaleza(-1));
    await page.getByLabel("Prioridade", { exact: true }).selectOption("alta");
    await page.getByRole("button", { name: "Adicionar" }).click();
    await expect(page.getByText(/Atrasada ·/)).toBeVisible();
    await page.getByRole("checkbox", { name: "Concluir Montar calendário editorial" }).check();
    await expect(page.getByRole("checkbox", { name: "Reabrir Montar calendário editorial" })).toBeChecked();
    await page.reload();
    await expect(page.getByRole("checkbox", { name: "Reabrir Montar calendário editorial" })).toBeChecked();
    await shot(page, "f3-01-projeto");

    await page.goto("/tasks?view=atrasadas");
    await expect(page.getByRole("link", { name: `Reunião de alinhamento ${RUN}` })).toBeVisible();
    await expect(page.getByRole("link", { name: PROJECT }).first()).toBeVisible();
    await shot(page, "f3-02-tarefas");
  });

  test("entrega no quadro, ajustes e aprovação do cliente", async ({ page }) => {
    await page.goto("/projects?q=" + encodeURIComponent(PROJECT));
    await page.getByRole("link", { name: PROJECT }).click();
    await page.getByRole("link", { name: "Entrega", exact: true }).click();
    await page.getByLabel("Título da entrega *").fill(PIECE);
    await page.getByLabel("Tipo").selectOption("Post / carrossel");
    await page.getByLabel("Link do arquivo").fill("drive.google.com/abc");
    await page.getByRole("button", { name: "Criar entrega" }).click();
    await expect(page.getByText("Informe um link começando com https://")).toBeVisible();
    await page.getByLabel("Link do arquivo").fill("https://drive.google.com/abc");
    await page.getByRole("button", { name: "Criar entrega" }).click();
    await expect(page.getByText("Entrega criada.")).toBeVisible();
    await expect(page.getByRole("link", { name: PROJECT })).toBeVisible();

    await page.goto("/deliverables?q=" + encodeURIComponent(PIECE));
    const card = page.getByRole("link", { name: PIECE });
    const target = page.locator("section[aria-label='Em produção']");
    const from = await card.boundingBox();
    const to = await target.boundingBox();
    await page.mouse.move(from!.x + 20, from!.y + 30);
    await page.mouse.down();
    await page.mouse.move(from!.x + 40, from!.y + 40, { steps: 5 });
    await page.mouse.move(to!.x + to!.width / 2, to!.y + 80, { steps: 12 });
    const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/deliverables"));
    await page.mouse.up();
    await expect(target.getByRole("link", { name: PIECE })).toBeVisible();
    await saved;
    await page.reload();
    await expect(page.locator("section[aria-label='Em produção']").getByRole("link", { name: PIECE })).toBeVisible();
    await shot(page, "f3-03-quadro");

    await page.getByRole("link", { name: PIECE }).click();
    await page.getByLabel("Retorno do cliente *").selectOption("reprovado");
    await page.getByRole("button", { name: "Registrar retorno" }).click();
    await expect(page.getByText("Descreva os ajustes pedidos")).toBeVisible();
    await page.getByLabel("Quem respondeu").selectOption({ label: "Carla Mendes" });
    await page.getByLabel("Comentários").fill("Trocar a foto da capa");
    await page.getByRole("button", { name: "Registrar retorno" }).click();
    await expect(page.getByText("Pedido de ajustes registrado.")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: new RegExp(PIECE) }).getByText("Ajustes")).toBeVisible();
    await expect(page.getByText("1 rodada(s) de ajuste")).toBeVisible();
    await page.getByLabel("Retorno do cliente *").selectOption("aprovado");
    await page.getByRole("button", { name: "Registrar retorno" }).click();
    await expect(page.getByText("Aprovação registrada.")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: new RegExp(PIECE) }).getByText("Aprovado")).toBeVisible();
    await expect(page.getByText("Trocar a foto da capa")).toBeVisible();
    await shot(page, "f3-04-aprovacao");

    await page.getByRole("link", { name: PROJECT }).click();
    await expect(page.getByText("1 de 1")).toBeVisible();
  });
});
