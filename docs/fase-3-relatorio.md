# Fase 3 — Operação da agência: relatório

Entregue em 04/12/2026 e publicado em https://somostese-crm.vercel.app.

## Antes da Fase 3
- Funil comercial no estilo Pipedrive/Trello: cards arrastáveis (mouse, toque e teclado), valor ponderado por etapa, negócios parados há 14 dias destacados, soltar em Ganha abre a venda e em Perdida pede o motivo.
- Base para revenda (whitelabel): Configurações → Marca (nome, cores com checagem de contraste, logos com checagem do tipo real do arquivo) aplicada no menu, login, título, app instalado e proposta impressa. Configurações → Funil para criar, renomear, reordenar e excluir etapas.

## O que foi construído
- Projetos: cartões por cliente com responsável, prazo, progresso das entregas, tarefas abertas e entregas aguardando o cliente. Criação a partir de um contrato ativo.
- Tarefas: minhas e da equipe (para quem tem permissão), abas Abertas, Atrasadas, Para hoje e Concluídas, conclusão em um clique, tarefas ligadas a projeto, entrega ou cliente, compartilhamento com a equipe.
- Entregas: quadro de produção arrastável (A fazer → Em produção → Revisão interna → Aguardando cliente → Ajustes → Aprovado → Entregue), link do arquivo, registro do retorno do cliente com quem respondeu. Aprovar ou pedir ajustes muda a etapa sozinho e conta as rodadas de ajuste.
- Campanhas: por cliente e plataforma, verba de mídia separada do fee, números lançados por dia (relançar o mesmo dia substitui), indicadores calculados (CTR, CPC, custo por lead, ROAS, uso da verba).
- Briefings: estruturados pelo Método TESE (Território, Estratégia, Sistema, Evolução), rascunho → enviado → aprovado, objetivo obrigatório para enviar ou aprovar, versão para imprimir.
- Tickets: protocolo automático, categoria, prioridade com prazo padrão (crítica 4 h, alta 1 dia, média 2 dias, baixa 5 dias), aviso de vencidos, histórico com comentários e mudanças de status/responsável, solução obrigatória para resolver.
- Atendimento: conversas por canal (WhatsApp, Instagram, telefone, e-mail, chat, interno) com protocolo, prazo para a primeira resposta, registro de mensagens recebidas, respostas e notas internas, de quem é a vez atualizado sozinho, satisfação no encerramento, transferência, atalho para WhatsApp e para abrir ticket.
- Agenda: calendário mensal da pessoa ou da equipe, compromissos por tipo (reunião, visita, ligação, follow-up, gravação, prazo, lembrete) e as tarefas que vencem em cada dia.

## Banco
- `20261207000001_branding.sql`: marca por organização, bucket público de logos por organização, funções de etapas do funil.
- `20261208000001_operations.sql`: tarefas ligadas a projeto e entrega, datas de conclusão automáticas, aprovação do cliente atualizando a entrega, herança de cliente do projeto.
- `20261209000001_service.sql`: prazo padrão e solução obrigatória nos tickets, histórico do ticket (tabela `ticket_notes` com RLS), protocolo e prazo de resposta no atendimento, mensagens atualizando a conversa.
Todas aplicadas no Supabase de produção e conferidas com consulta.

## Evidências
- `tsc`, `eslint` e `next build` sem erros.
- `tests/e2e/fase3.spec.ts`: 7 de 7 passando (projeto e tarefas, entrega no quadro com ajustes e aprovação, campanha e indicadores, briefing, ticket, atendimento, agenda).
- `tests/e2e/whitelabel.spec.ts`: 2 de 2 (marca própria aplicada no sistema e no login, funil editável).
- `tests/e2e/fase2.spec.ts`: 6 de 6 continuam passando.
- Produção: telas novas respondem 200 sem erro, logado como administrador. Nenhum dado de teste foi criado em produção.

## Pendências conhecidas
- Atendimento ainda é registro manual: receber e enviar mensagens pelo WhatsApp e Instagram depende da conta Meta Business verificada (integração prevista na Fase 5).
- Rodar todas as suítes e2e de uma vez esbarra no limite de tentativas de login local; cada arquivo roda limpo separadamente.
