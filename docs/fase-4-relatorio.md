# Fase 4 — Customer Success e Carteira

## O que foi entregue

**Health Score real (0 a 100)**, calculado no banco a partir dos dados do CRM, com 8 fatores pedidos na especificação:

| Fator | Peso | Como é medido |
|---|---|---|
| Frequência de contato | 20 | Dias desde a última interação, mensagem de atendimento ou reunião (até 15 dias = 100; mais de 60 = 0) |
| Histórico de atendimento | 15 | Tickets abertos, atrasados e críticos |
| Reclamações | 15 | Tickets de cancelamento, atendimentos e feedbacks com nota ≤ 2 nos últimos 90 dias |
| Pendências | 15 | Tarefas e entregas atrasadas |
| Satisfação | 15 | Média das notas de atendimento e feedback (180 dias); sem dados = neutro |
| Utilização dos serviços | 10 | Fee ativo + projeto ou campanha em andamento |
| Risco de cancelamento | 10 | Alertas de risco em aberto |
| Inadimplência | 10 | Faturas vencidas (entra na conta só quando houver faturas lançadas) |

Faixas: **verde** ≥ 70 (saudável), **amarelo** 40–69 (atenção), **vermelho** < 40 (risco). A nota é recalculada sozinha quando tem mais de 12 horas, ao clicar em "Recalcular" e na hora em que se registra alerta de risco ou feedback. Todo cálculo fica no histórico.

**Jornada pelo Método TESE** com as 10 etapas da especificação (Boas-vindas → Retenção), agrupadas em Território, Estratégia, Sistema e Evolução, cada uma com prazo de referência. Quando uma empresa vira cliente, a jornada de boas-vindas começa automaticamente. Clientes antigos entraram em "Acompanhamento recorrente".

**Ficha de Customer Success por cliente** (`/customer-success/[id]`): fatores da nota com explicação, histórico, jornada com botão para concluir a etapa (com anotação), registro de plano de ação, contato preventivo, alerta de risco, oportunidade de expansão, feedback e pesquisa de satisfação (nota obrigatória; motivo da insatisfação obrigatório para nota ≤ 3), marcação de cliente estratégico e geração de tarefa preventiva para o responsável.

**Painel** (`/customer-success`): totais por faixa, clientes sem contato há 30+ dias, etapas atrasadas e receita mensal em risco; filtros por saúde, responsável, estratégicos, sem contato, etapa atrasada e renovação em 60 dias.

**Carteira** (`/portfolio`): por responsável, clientes, fee mensal e participação, nota média, clientes em risco (com receita), atenção, sem contato, renovações em 60 dias e oportunidades de expansão; lista de clientes que precisam de atenção e o motivo.

## Banco
Migração `20261210000001_customer_success.sql`: colunas novas (`companies.is_strategic`, motivo/nota/conclusão nas ações, prazo e anotação na jornada), funções `last_contact_at`, `recalculate_health`, `advance_journey`, gatilho que inicia a jornada e preenchimento das jornadas dos clientes existentes. Tudo com RLS da organização.

## Testes
`tests/e2e/fase4.spec.ts` — 5 testes passando: novo cliente entra na jornada com nota; feedback exige nota e motivo; alerta de risco derruba a nota até ser concluído; avanço de jornada, estratégico e tarefa preventiva; carteira.

## Fica para depois
Financeiro (faturas e comissões) ainda não tem telas; quando as faturas forem lançadas, a inadimplência passa a contar na nota sem mudança no cálculo.
