# SOMOSTESE CRM Intelligence

CRM interno da TESE (Marketing | Vendas | Audiovisual). Next.js 16 + TypeScript + Tailwind + Supabase (Auth, Postgres com RLS, Storage) + PWA.

## Rodar localmente

1. `npm install`
2. Supabase local (Docker): `npx supabase start`
3. Copie `.env.example` para `.env.local` e preencha com as chaves mostradas pelo `supabase status`.
4. `npm run dev` e abra `http://localhost:3000/setup` para criar a organização e o primeiro administrador (exige o `SETUP_TOKEN`).

## Publicar em um projeto Supabase na nuvem

1. `npx supabase link --project-ref <ref>` e `npx supabase db push` (aplica `supabase/migrations`).
2. No painel do Supabase: desative cadastro público, ative MFA TOTP, configure SMTP e adicione `<SITE_URL>/auth/callback` nas URLs de redirecionamento.
3. Configure as variáveis do `.env.example` na hospedagem. A `SUPABASE_SERVICE_ROLE_KEY` fica só no servidor.

## Testes

| Comando | O que verifica |
| --- | --- |
| `npm run test:db` | RLS, isolamento entre organizações, permissões, auditoria e cálculos do dashboard |
| `npm test` | Testes unitários (períodos, formatação, validação) |
| `npm run test:e2e` | Fluxos completos no navegador (precisa do app rodando em produção na porta 3000) |
| `npm run typecheck` / `npm run lint` | Tipos e lint |

## Estrutura

- `src/app/(auth)` login, recuperação de senha, MFA e setup
- `src/app/(dashboard)` cada módulo em sua própria rota
- `src/modules/*` server actions e regras por módulo
- `src/config/navigation.ts` menu, permissões e fase de cada módulo
- `src/styles/tokens.css` tokens da marca (preto #111111, creme #F2EFEA, laranja #E94B2B)
- `public/brand` logos oficiais da TESE (não redesenhar)
- `supabase/migrations` schema, segurança (RLS) e funções do dashboard
