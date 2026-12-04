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

  test("campanha com verba, números do dia e indicadores", async ({ page }) => {
    await page.goto("/campaigns/new");
    await page.getByRole("button", { name: "Criar campanha" }).click();
    await expect(page.getByText("Selecione a plataforma")).toBeVisible();
    await page.getByLabel("Nome da campanha *").fill(`Leads verão ${RUN}`);
    await page.getByLabel("Cliente *").selectOption({ label: `${CO} (${CO} Ltda)` });
    await page.getByLabel("Projeto").selectOption({ label: PROJECT });
    await page.getByLabel("Plataforma *").selectOption("meta_ads");
    await page.getByLabel("Objetivo").selectOption("Gerar leads");
    await page.getByLabel("Status *").selectOption("ativa");
    await page.getByLabel("Verba de mídia (R$)").fill("1.000,00");
    await page.getByRole("button", { name: "Criar campanha" }).click();
    await expect(page.getByText("Campanha criada.")).toBeVisible();

    await page.getByRole("button", { name: "Lançar números do dia" }).click();
    await expect(page.getByText("Preencha ao menos um número")).toBeVisible();
    await page.getByLabel("Impressões").fill("10000");
    await page.getByLabel("Cliques").fill("20000");
    await page.getByRole("button", { name: "Lançar números do dia" }).click();
    await expect(page.getByText("Mais cliques que impressões")).toBeVisible();
    await page.getByLabel("Cliques").fill("250");
    await page.getByLabel("Investido (R$)").fill("300,00");
    await page.getByLabel("Leads").fill("12");
    await page.getByLabel("Conversões / vendas").fill("3");
    await page.getByLabel("Receita gerada (R$)").fill("1.500,00");
    await page.getByRole("button", { name: "Lançar números do dia" }).click();
    await expect(page.getByText("Números lançados.")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Custo por lead R$ 25,00")).toBeVisible();
    await expect(page.getByText("5,00x")).toBeVisible();
    await expect(page.getByText("30% de R$ 1.000,00")).toBeVisible();
    await shot(page, "f3-05-campanha");
    await page.goto("/campaigns?q=" + encodeURIComponent(`Leads verão ${RUN}`));
    await expect(page.getByRole("cell", { name: "R$ 25,00" })).toBeVisible();
  });

  test("briefing pelo Método TESE: rascunho e aprovação", async ({ page }) => {
    await page.goto("/briefings/new");
    await page.getByLabel("Título *").fill(`Briefing verão ${RUN}`);
    await page.getByLabel("Cliente *").selectOption({ label: `${CO} (${CO} Ltda)` });
    await page.getByLabel("Público-alvo").fill("Famílias do bairro, 25 a 45 anos");
    await page.getByLabel("Status *").selectOption("aprovado");
    await page.getByRole("button", { name: "Criar briefing" }).click();
    await expect(page.getByText("Defina o objetivo antes de enviar ou aprovar")).toBeVisible();
    await expect(page.getByLabel("Público-alvo")).toHaveValue("Famílias do bairro, 25 a 45 anos");
    await page.getByLabel("Objetivo").fill("40 pedidos por semana no delivery");
    await page.getByRole("button", { name: "Criar briefing" }).click();
    await expect(page.getByText("Briefing criado.")).toBeVisible();
    await expect(page.getByText("40 pedidos por semana no delivery")).toBeVisible();
    await expect(page.getByRole("heading", { name: new RegExp(`Briefing verão ${RUN}`) }).getByText("Aprovado")).toBeVisible();
    await shot(page, "f3-06-briefing");
  });

  test("ticket com protocolo, prazo padrão e solução obrigatória", async ({ page }) => {
    await page.goto("/tickets/new");
    await page.getByRole("button", { name: "Abrir ticket" }).click();
    await expect(page.getByText("Descreva o assunto")).toBeVisible();
    await page.getByLabel("Assunto *").fill(`Ajustar arte do cardápio ${RUN}`);
    await page.getByLabel("Categoria *").selectOption("criativo");
    await page.getByLabel("Prioridade *").selectOption("critica");
    await expect(page.getByText("Prazo padrão: 4 horas")).toBeVisible();
    await page.getByLabel("Cliente", { exact: true }).selectOption({ label: `${CO} (${CO} Ltda)` });
    await page.getByLabel("Solicitante").selectOption({ label: "Carla Mendes" });
    await page.getByRole("button", { name: "Abrir ticket" }).click();
    await expect(page.getByText(/Ticket aberto com o protocolo \d{8}-\d{6}/)).toBeVisible();
    await page.getByLabel("Comentário").fill("Cliente mandou a foto nova por WhatsApp");
    await page.getByRole("button", { name: "Comentar" }).click();
    await expect(page.getByText("Comentário adicionado.")).toBeVisible();
    await page.getByLabel("Status *").selectOption("resolvido");
    await page.getByRole("button", { name: "Salvar ticket" }).click();
    await expect(page.getByText("Descreva a solução para resolver o ticket")).toBeVisible();
    await page.getByLabel("Solução *").fill("Arte refeita e enviada");
    await page.getByRole("button", { name: "Salvar ticket" }).click();
    await expect(page.getByText("Ticket atualizado.")).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Status: aberto → resolvido/)).toBeVisible();
    await expect(page.getByText("Cliente mandou a foto nova por WhatsApp")).toBeVisible();
    await shot(page, "f3-07-ticket");
  });

  test("atendimento registra conversa, primeira resposta e encerramento", async ({ page }) => {
    await page.goto("/service/new");
    await page.getByRole("button", { name: "Abrir atendimento" }).click();
    await expect(page.getByText("Informe o cliente ou o contato")).toBeVisible();
    await page.getByLabel("Assunto *").fill(`Dúvida sobre fatura ${RUN}`);
    await page.getByLabel("Cliente", { exact: true }).selectOption({ label: `${CO} (${CO} Ltda)` });
    await page.getByLabel("Contato", { exact: true }).selectOption({ label: "Carla Mendes" });
    await page.getByLabel("O que o cliente disse").fill("Oi, recebi a fatura e queria entender o valor");
    await page.getByRole("button", { name: "Abrir atendimento" }).click();
    await expect(page.getByText("Oi, recebi a fatura e queria entender o valor")).toBeVisible();
    await expect(page.getByRole("heading", { name: new RegExp(`Dúvida sobre fatura ${RUN}`) }).getByText("Aguardando equipe")).toBeVisible();
    await page.getByLabel("Mensagem").fill("Olá Carla! O valor inclui a verba de mídia de novembro.");
    await page.getByRole("button", { name: "Registrar" }).click();
    await expect(page.getByText("O valor inclui a verba de mídia")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: new RegExp(`Dúvida sobre fatura ${RUN}`) }).getByText("Aguardando cliente")).toBeVisible();
    await expect(page.getByText(/primeira resposta em/)).toBeVisible();
    await page.getByLabel("Satisfação do cliente").selectOption("5");
    await page.getByRole("button", { name: "Encerrar atendimento" }).click();
    await expect(page.getByRole("button", { name: "Reabrir atendimento" })).toBeVisible();
    await shot(page, "f3-08-atendimento");
  });

  test("agenda: compromisso aparece no dia certo", async ({ page }) => {
    const day = fortaleza(2);
    await page.goto(`/agenda/new?dia=${day}`);
    await page.getByLabel("Título *").fill(`Gravação reels ${RUN}`);
    await page.getByLabel("Tipo *").selectOption("gravacao");
    await page.getByLabel("Início *").fill(`${day}T21:30`);
    await page.getByLabel("Fim").fill(`${day}T20:00`);
    await page.getByRole("button", { name: "Agendar" }).click();
    await expect(page.getByText("O fim deve ser depois do início")).toBeVisible();
    await page.getByLabel("Fim").fill(`${day}T23:00`);
    await page.getByLabel("Cliente", { exact: true }).selectOption({ label: `${CO} (${CO} Ltda)` });
    await page.getByLabel("Local ou link").fill("Loja do bairro");
    await page.getByRole("button", { name: "Agendar" }).click();
    await expect(page.getByText("Compromisso agendado.")).toBeVisible();
    await expect(page.getByRole("link", { name: new RegExp(`21:30–23:00.*Gravação reels ${RUN}`) })).toBeVisible();
    await shot(page, "f3-09-agenda");
  });
});
