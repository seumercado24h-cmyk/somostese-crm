# Fase 5 — Inteligência e automações

## Automações (`/automations`)
As 10 regras da especificação, criadas para cada organização, com liga/desliga e parâmetros editáveis (dias, horas, nota mínima):

| Regra | Quando | O que faz |
|---|---|---|
| Distribuir novo lead | Lead criado com "Distribuir automaticamente" | Rodízio entre a equipe comercial ativa |
| Lead sem contato | Lead novo sem interação após X horas | Avisa o responsável e o gestor |
| Follow-up de proposta | Proposta enviada há X dias sem resposta | Cria tarefa de follow-up |
| Venda → implantação | Venda registrada | Cria projeto "Implantação" e tarefa de kickoff |
| Cliente ativado → jornada | Empresa vira cliente | Inicia a jornada TESE |
| Acompanhamento D+30 | 30 dias de cliente | Cria tarefa de reunião de resultados |
| Chamado atrasado | Ticket passou do prazo | Avisa responsável e gestores |
| Health baixo | Nota abaixo do limite | Alerta de risco + aviso |
| Cliente sem contato | X dias sem interação | Tarefa de contato preventivo |
| Expansão | Oportunidade de expansão registrada | Avisa o responsável comercial |

Cada execução fica no histórico (status sucesso, falha, ignorada) com o registro afetado. Não duplica: a mesma regra não age duas vezes sobre o mesmo item. Falhas ficam registradas e são tentadas de novo até 3 vezes. As regras agendadas rodam a cada 15 minutos no banco (pg_cron) e também podem ser disparadas em "Executar agora".

## Relatórios (`/reports`)
Vendas por período e por vendedor, conversão de leads, receita, novos clientes e perdidos, churn, MRR, ticket médio, desempenho da equipe, atendimentos, SLA, produtividade, health score, retenção, oportunidades abertas e previsão. Filtros por período, colaborador, equipe e serviço, com comparação ao período anterior em cada indicador. Exportação em Excel (uma aba por tabela), CSV e PDF (versão para impressão). Exportar exige a permissão de relatórios.

## IA (`/ai`)
Resumo de cliente (com riscos de cancelamento e oportunidades), análise de oportunidade com próximos passos, resumo de atendimento com sugestão de resposta, classificação de chamado e relatório executivo do período. A IA só recebe dados que o próprio usuário pode ver (mesmas regras de acesso do CRM) e não recebe telefone, e-mail nem CNPJ. Cada pedido fica registrado com status e consumo. Sem chave configurada, a tela avisa e o botão fica desligado, sem resultado inventado. Atalho "Analisar com IA" na ficha de Customer Success.

## Banco
Migrações `20261211000001_automations.sql`, `20261211000002_reports.sql`, `20261211000003_ai.sql` e `20261211000004_ai_org.sql` (organização preenchida em cada análise), todas aplicadas na nuvem.

## Testes
`tests/e2e/fase5.spec.ts`: 6 testes passando (regras e validação, rodízio, executar agora, expansão, relatórios com exportação, IA).

## Fica para depois
Financeiro (faturas e comissões) ainda sem telas; a receita dos relatórios usa vendas e fees cadastrados.

## Como ligar a IA
1. Em console.anthropic.com → Settings → API Keys, criar uma chave (começa com `sk-ant-api03-`).
2. Na Vercel, projeto somostese-crm → Settings → Environment Variables, criar `ANTHROPIC_API_KEY` com essa chave em Production (e Preview, se usar).
3. Publicar de novo (um novo commit ou Redeploy). A variável só vale para publicações feitas depois de salva.
