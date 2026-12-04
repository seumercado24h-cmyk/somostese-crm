# Fase 2 — Comercial: relatório

Entregue em 04/12/2026 e publicado em https://somostese-crm.vercel.app.

## O que foi construído
- Empresas e clientes: cadastro completo (CNPJ validado, segmento, porte, status, classificação, responsável, origem, site, Instagram, endereço) e ficha com fee ativo, total vendido, negociações, propostas, vendas, contratos e histórico.
- Contatos: vários por empresa, um principal, autorizados, link direto para WhatsApp.
- Serviços: catálogo da TESE com cobrança mensal (fee) ou projeto (valor único).
- Leads: origem, temperatura, prioridade, histórico de contato, conversão em empresa + contato + negociação numa única transação (`convert_lead`).
- Funil: kanban por etapa, troca de etapa no card, perda com motivo, reabertura, abas Ganhas/Perdidas.
- Propostas: itens mensais e de projeto, totais calculados no banco, status, versão para imprimir/PDF com a marca.
- Vendas: `register_sale` fecha negociação, aceita proposta, torna a empresa cliente e cria contrato + assinatura (MRR). `cancel_sale` desfaz contrato e fee.
- Contratos: lista com aviso de renovação, edição sincronizada com o fee recorrente.

## Banco
Migração `20261206000001_commercial.sql` aplicada no Supabase de produção (verificada: 4 funções, 4 colunas novas).

## Evidências
- `tsc`, `eslint` e `next build` sem erros; 16 testes unitários passando.
- `tests/e2e/fase2.spec.ts`: 6 de 6 passando contra o banco local (empresa e contato, lead convertido, funil, proposta com fee e projeto + impressão, venda gerando cliente/contrato/MRR, cancelamento).
- Produção: as 14 telas novas respondem 200 sem erro, logado como administrador.

## Pendências conhecidas
- `supabase/tests/security.test.sql` exige banco vazio (roda só após `supabase db reset`).
- Envio automático de proposta por WhatsApp depende da integração com a Meta (fase seguinte).
