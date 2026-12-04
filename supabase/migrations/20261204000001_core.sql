-- =====================================================================
-- SOMOSTESE CRM INTELLIGENCE — 0001 Núcleo: organizações, perfis, papéis,
-- permissões, equipes, helpers de segurança e auditoria.
-- =====================================================================

create extension if not exists citext with schema extensions;

-- Schema privado: funções auxiliares não expostas pela API REST.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Organizações (preparado para SaaS multi-tenant)
-- ---------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  legal_name text,
  cnpj text check (cnpj is null or cnpj ~ '^[0-9]{14}$'),
  settings jsonb not null default '{"mfa_required_for_admins": false}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Catálogo global de permissões (módulo.ação)
create table public.permissions (
  key text primary key check (key ~ '^[a-z_]+\.[a-z_]+$'),
  module text not null,
  action text not null,
  description text not null
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  key text not null check (key ~ '^[a-z_]{2,40}$'),
  name text not null,
  description text,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, key)
);

create table public.role_permissions (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role_id, permission_key)
);
create index on public.role_permissions (organization_id);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  description text,
  leader_id uuid,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  role_id uuid not null references public.roles(id) on delete restrict,
  team_id uuid references public.teams(id) on delete set null,
  full_name text not null check (char_length(full_name) between 2 and 120),
  email extensions.citext not null,
  phone text,
  job_title text,
  avatar_url text,
  is_active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, email)
);
create index on public.profiles (organization_id);
create index on public.profiles (role_id);
alter table public.teams add constraint teams_leader_fk foreign key (leader_id) references public.profiles(id) on delete set null;

-- ---------------------------------------------------------------------
-- Helpers de segurança (SECURITY DEFINER, search_path fixo)
-- ---------------------------------------------------------------------
create or replace function private.current_org_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select p.organization_id from public.profiles p
  where p.id = auth.uid() and p.is_active
$$;

create or replace function private.has_perm(p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    join public.role_permissions rp on rp.role_id = p.role_id
    where p.id = auth.uid() and p.is_active and rp.permission_key = p_key
  )
$$;

grant execute on function private.current_org_id() to authenticated;
grant execute on function private.has_perm(text) to authenticated;

-- Versão pública para a aplicação consultar as próprias permissões
create or replace function public.my_permissions()
returns setof text language sql stable security definer set search_path = '' as $$
  select rp.permission_key from public.profiles p
  join public.role_permissions rp on rp.role_id = p.role_id
  where p.id = auth.uid() and p.is_active
$$;
revoke execute on function public.my_permissions() from public, anon;
grant execute on function public.my_permissions() to authenticated;

-- ---------------------------------------------------------------------
-- Triggers genéricos
-- ---------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Preenche organização e autor a partir da sessão; impede troca de organização.
create or replace function private.set_org_and_author()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.organization_id := coalesce(new.organization_id, private.current_org_id());
      if new.organization_id is distinct from private.current_org_id() then
        raise exception 'Organização inválida para o usuário' using errcode = '42501';
      end if;
      if to_jsonb(new) ? 'created_by' and (to_jsonb(new)->>'created_by') is null then
        new := jsonb_populate_record(new, jsonb_build_object('created_by', auth.uid()));
      end if;
    end if;
  elsif tg_op = 'UPDATE' then
    if new.organization_id is distinct from old.organization_id then
      raise exception 'Não é permitido mover registros entre organizações' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Auditoria
-- ---------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid references public.organizations(id) on delete cascade,
  actor_id uuid,
  table_name text not null,
  record_id text,
  action text not null check (action in ('INSERT','UPDATE','DELETE')),
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_logs (organization_id, created_at desc);
create index on public.audit_logs (table_name, record_id);

create or replace function private.audit_row()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_org uuid;
begin
  v_org := coalesce((v_new->>'organization_id')::uuid, (v_old->>'organization_id')::uuid);
  if tg_table_name = 'organizations' then
    v_org := coalesce((v_new->>'id')::uuid, (v_old->>'id')::uuid);
  end if;
  insert into public.audit_logs (organization_id, actor_id, table_name, record_id, action, old_data, new_data)
  values (v_org, auth.uid(), tg_table_name, coalesce(v_new->>'id', v_old->>'id'), tg_op, v_old, v_new);
  return null;
end $$;

-- ---------------------------------------------------------------------
-- Limite de taxa (operações sensíveis no servidor)
-- ---------------------------------------------------------------------
create table private.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key, window_start)
);

create or replace function public.check_rate_limit(p_key text, p_max int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  insert into private.rate_limits (key, window_start, hits) values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = private.rate_limits.hits + 1
  returning hits into v_hits;
  delete from private.rate_limits where window_start < now() - interval '1 day';
  return v_hits <= p_max;
end $$;
revoke execute on function public.check_rate_limit(text,int,int) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text,int,int) to service_role;
