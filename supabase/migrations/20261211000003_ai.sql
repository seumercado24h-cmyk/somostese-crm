-- Fase 5 · Inteligência artificial: registro de cada análise (quem pediu, sobre o quê, custo em tokens, falhas).
create table if not exists public.ai_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('cliente','oportunidade','atendimento','ticket','relatorio')),
  entity_id uuid,
  entity_label text,
  model text,
  status text not null default 'sucesso' check (status in ('sucesso','falha')),
  output text,
  error text,
  input_tokens int,
  output_tokens int,
  created_at timestamptz not null default now()
);
create index if not exists ai_requests_org_created on public.ai_requests (organization_id, created_at desc);
create index if not exists ai_requests_entity on public.ai_requests (entity_id, created_at desc);

alter table public.ai_requests enable row level security;
alter table public.ai_requests force row level security;
drop policy if exists ai_requests_select on public.ai_requests;
drop policy if exists ai_requests_insert on public.ai_requests;
-- Cada um vê as próprias análises; quem administra configurações vê todas da organização.
create policy ai_requests_select on public.ai_requests for select to authenticated
  using (organization_id = (select private.current_org_id()) and (profile_id = (select auth.uid()) or (select private.has_perm('settings.update'))));
create policy ai_requests_insert on public.ai_requests for insert to authenticated
  with check (organization_id = (select private.current_org_id()) and profile_id = (select auth.uid()) and (select private.has_perm('ai.use')));
grant select, insert on public.ai_requests to authenticated;
grant all on public.ai_requests to service_role;
