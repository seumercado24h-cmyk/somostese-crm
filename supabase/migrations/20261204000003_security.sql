-- =====================================================================
-- 0003 Segurança: catálogo de permissões, papéis padrão, RLS em todas as
-- tabelas, triggers de organização/autoria/auditoria e bootstrap.
-- =====================================================================

-- ---------------- Catálogo de permissões ----------------
insert into public.permissions (key, module, action, description)
select m.module || '.' || a.action, m.module, a.action, m.label || ' — ' || a.label
from (values
  ('dashboard','Dashboard'), ('leads','Leads'), ('companies','Empresas e clientes'),
  ('contacts','Contatos'), ('pipeline','Etapas do funil'), ('opportunities','Negociações'),
  ('proposals','Propostas'), ('services','Serviços e pacotes'), ('sales','Vendas'),
  ('contracts','Contratos'), ('projects','Projetos'), ('campaigns','Campanhas'),
  ('deliverables','Entregas e aprovações'), ('briefings','Briefings'), ('service','Atendimento'),
  ('tickets','Tickets'), ('tasks','Tarefas'), ('agenda','Agenda'), ('interactions','Histórico de interações'),
  ('customer_success','Customer Success'), ('finance','Financeiro'), ('goals','Metas'),
  ('automations','Automações'), ('integrations','Integrações'), ('attachments','Documentos'),
  ('users','Usuários e equipes')
) as m(module, label)
cross join (values ('read','visualizar'), ('create','criar'), ('update','editar'), ('delete','excluir')) as a(action, label);

insert into public.permissions (key, module, action, description) values
  ('leads.read_all','leads','read_all','Leads — ver de todos os responsáveis'),
  ('opportunities.read_all','opportunities','read_all','Negociações — ver de todos os responsáveis'),
  ('service.read_all','service','read_all','Atendimento — ver de todos os atendentes'),
  ('tickets.read_all','tickets','read_all','Tickets — ver de todos os responsáveis'),
  ('tasks.read_all','tasks','read_all','Tarefas — ver de toda a equipe'),
  ('agenda.read_all','agenda','read_all','Agenda — ver de toda a equipe'),
  ('reports.read','reports','read','Relatórios — visualizar'),
  ('reports.export','reports','export','Relatórios — exportar'),
  ('settings.read','settings','read','Configurações — visualizar'),
  ('settings.update','settings','update','Configurações — editar'),
  ('audit.read','audit','read','Auditoria — visualizar'),
  ('ai.use','ai','use','Inteligência artificial — usar')
on conflict do nothing;
delete from public.permissions where key = 'dashboard.create' or key = 'dashboard.update' or key = 'dashboard.delete';

-- ---------------- Integridade entre organizações ----------------
-- Impede que um registro aponte para registros de outra organização.
create or replace function private.enforce_same_org_refs()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_val text;
  v_ref_org uuid;
  v_row jsonb := to_jsonb(new);
begin
  for r in
    select a.attname as col, cl.relname as reftable
    from pg_catalog.pg_constraint c
    join pg_catalog.pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    join pg_catalog.pg_class cl on cl.oid = c.confrelid
    join pg_catalog.pg_namespace n on n.oid = cl.relnamespace
    where c.conrelid = tg_relid and c.contype = 'f' and n.nspname = 'public'
      and cardinality(c.conkey) = 1
      and cl.relname not in ('organizations','permissions')
      and a.attname <> 'organization_id'
  loop
    v_val := v_row ->> r.col;
    if v_val is not null then
      execute format('select organization_id from public.%I where id = $1', r.reftable)
        into v_ref_org using v_val::uuid;
      if v_ref_org is distinct from (v_row ->> 'organization_id')::uuid then
        raise exception 'Referência inválida em %.%', tg_table_name, r.col using errcode = '42501';
      end if;
    end if;
  end loop;
  return new;
end $$;

-- ---------------- RLS genérica por módulo ----------------
create table private.table_modules (
  table_name text primary key,
  module text not null,
  owner_col text
);
insert into private.table_modules values
  ('services','services',null), ('service_packages','services',null), ('service_package_items','services',null),
  ('companies','companies',null), ('contacts','contacts',null), ('leads','leads','owner_id'),
  ('pipeline_stages','pipeline',null), ('opportunities','opportunities','owner_id'),
  ('proposals','proposals',null), ('proposal_items','proposals',null), ('sales','sales',null),
  ('contracts','contracts',null), ('subscriptions','finance',null), ('projects','projects',null),
  ('campaigns','campaigns',null), ('campaign_metrics','campaigns',null),
  ('deliverables','deliverables',null), ('approvals','deliverables',null), ('briefings','briefings',null),
  ('conversations','service','assignee_id'), ('messages','service',null),
  ('tickets','tickets','assignee_id'), ('tasks','tasks','assignee_id'), ('appointments','agenda','owner_id'),
  ('interactions','interactions',null), ('health_scores','customer_success',null),
  ('customer_journeys','customer_success',null), ('success_actions','customer_success',null),
  ('invoices','finance',null), ('commissions','finance',null), ('goals','goals',null),
  ('automation_rules','automations',null), ('automation_runs','automations',null),
  ('integrations','integrations',null), ('integration_events','integrations',null),
  ('attachments','attachments',null);

do $$
declare
  t record;
  v_owner text;
begin
  for t in select * from private.table_modules loop
    execute format('alter table public.%I enable row level security', t.table_name);
    execute format('alter table public.%I force row level security', t.table_name);

    if t.owner_col is null then
      v_owner := '';
    else
      v_owner := format(' and (private.has_perm(%L) or %I = (select auth.uid()) or created_by = (select auth.uid())%s)',
        t.module || '.read_all', t.owner_col,
        case when t.table_name = 'tasks' then ' or is_shared' else '' end);
    end if;

    execute format($p$create policy "%1$s_select" on public.%1$I for select to authenticated
      using (organization_id = (select private.current_org_id()) and (select private.has_perm(%2$L))%3$s)$p$,
      t.table_name, t.module || '.read', v_owner);
    execute format($p$create policy "%1$s_insert" on public.%1$I for insert to authenticated
      with check (organization_id = (select private.current_org_id()) and (select private.has_perm(%2$L)))$p$,
      t.table_name, t.module || '.create');
    execute format($p$create policy "%1$s_update" on public.%1$I for update to authenticated
      using (organization_id = (select private.current_org_id()) and (select private.has_perm(%2$L))%3$s)
      with check (organization_id = (select private.current_org_id()))$p$,
      t.table_name, t.module || '.update', v_owner);
    execute format($p$create policy "%1$s_delete" on public.%1$I for delete to authenticated
      using (organization_id = (select private.current_org_id()) and (select private.has_perm(%2$L))%3$s)$p$,
      t.table_name, t.module || '.delete', v_owner);

    execute format('create trigger a_set_org before insert or update on public.%I for each row execute function private.set_org_and_author()', t.table_name);
    execute format('create trigger b_same_org_refs before insert or update on public.%I for each row execute function private.enforce_same_org_refs()', t.table_name);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t.table_name);
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit_row()', t.table_name);
  end loop;
end $$;

-- ---------------- Tabelas de núcleo: políticas específicas ----------------
alter table public.organizations enable row level security;
alter table public.permissions enable row level security;
alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.teams enable row level security;
alter table public.profiles enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

create policy organizations_select on public.organizations for select to authenticated
  using (id = (select private.current_org_id()));
create policy organizations_update on public.organizations for update to authenticated
  using (id = (select private.current_org_id()) and (select private.has_perm('settings.update')))
  with check (id = (select private.current_org_id()));

create policy permissions_select on public.permissions for select to authenticated using (true);

create policy roles_select on public.roles for select to authenticated
  using (organization_id = (select private.current_org_id()));
create policy roles_write on public.roles for all to authenticated
  using (organization_id = (select private.current_org_id()) and (select private.has_perm('users.update')) and not is_system)
  with check (organization_id = (select private.current_org_id()) and (select private.has_perm('users.update')) and not is_system);

create policy role_permissions_select on public.role_permissions for select to authenticated
  using (organization_id = (select private.current_org_id()));
create policy role_permissions_write on public.role_permissions for all to authenticated
  using (organization_id = (select private.current_org_id()) and (select private.has_perm('users.update'))
         and not exists (select 1 from public.roles r where r.id = role_id and r.is_system))
  with check (organization_id = (select private.current_org_id()) and (select private.has_perm('users.update'))
         and not exists (select 1 from public.roles r where r.id = role_id and r.is_system));

create policy teams_select on public.teams for select to authenticated
  using (organization_id = (select private.current_org_id()));
create policy teams_insert on public.teams for insert to authenticated
  with check (organization_id = (select private.current_org_id()) and (select private.has_perm('users.create')));
create policy teams_update on public.teams for update to authenticated
  using (organization_id = (select private.current_org_id()) and (select private.has_perm('users.update')))
  with check (organization_id = (select private.current_org_id()));
create policy teams_delete on public.teams for delete to authenticated
  using (organization_id = (select private.current_org_id()) and (select private.has_perm('users.delete')));

create policy profiles_select on public.profiles for select to authenticated
  using (organization_id = (select private.current_org_id()));
create policy profiles_update on public.profiles for update to authenticated
  using (organization_id = (select private.current_org_id())
         and (id = (select auth.uid()) or (select private.has_perm('users.update'))))
  with check (organization_id = (select private.current_org_id()));
-- Inserção/remoção de perfis: somente pelo servidor (service_role).

create policy notifications_select on public.notifications for select to authenticated
  using (profile_id = (select auth.uid()));
create policy notifications_insert on public.notifications for insert to authenticated
  with check (organization_id = (select private.current_org_id()));
create policy notifications_update on public.notifications for update to authenticated
  using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));
create policy notifications_delete on public.notifications for delete to authenticated
  using (profile_id = (select auth.uid()));

create policy audit_select on public.audit_logs for select to authenticated
  using (organization_id = (select private.current_org_id()) and (select private.has_perm('audit.read')));

-- Protege campos sensíveis do perfil: papel, organização, equipe e status.
create or replace function private.guard_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and (
       new.role_id is distinct from old.role_id or new.organization_id is distinct from old.organization_id
    or new.is_active is distinct from old.is_active or new.team_id is distinct from old.team_id
    or new.email is distinct from old.email) then
    if not private.has_perm('users.update') then
      raise exception 'Sem permissão para alterar papel, equipe, status ou e-mail' using errcode = '42501';
    end if;
    if new.id = auth.uid() and (new.is_active is false or new.role_id is distinct from old.role_id) then
      raise exception 'Você não pode desativar ou trocar o próprio papel' using errcode = '42501';
    end if;
  end if;
  if not exists (select 1 from public.roles r where r.id = new.role_id and r.organization_id = new.organization_id) then
    raise exception 'Papel não pertence à organização' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_profile before insert or update on public.profiles for each row execute function private.guard_profile();

create trigger set_updated_at before update on public.organizations for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.roles for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.teams for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.profiles for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.notifications for each row execute function private.set_updated_at();
create trigger a_set_org before insert or update on public.teams for each row execute function private.set_org_and_author();
create trigger a_set_org before insert or update on public.notifications for each row execute function private.set_org_and_author();
create trigger b_same_org_refs before insert or update on public.teams for each row execute function private.enforce_same_org_refs();
create trigger b_same_org_refs before insert or update on public.notifications for each row execute function private.enforce_same_org_refs();
create trigger audit after insert or update or delete on public.organizations for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.roles for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.role_permissions for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.teams for each row execute function private.audit_row();
create trigger audit after insert or update or delete on public.profiles for each row execute function private.audit_row();

-- Anônimos não acessam nenhuma tabela.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
-- Auditoria é somente leitura para usuários.
revoke insert, update, delete, truncate on public.audit_logs from authenticated;

-- ---------------- Papéis padrão e etapas do funil ----------------
create or replace function private.seed_organization(p_org uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_role uuid;
  r record;
begin
  for r in select * from (values
    ('admin','Administrador','Acesso total ao sistema', array['%']),
    ('gestor','Gestor','Indicadores, equipes, clientes, vendas e relatórios',
      array['dashboard.%','leads.%','companies.%','contacts.%','pipeline.read','opportunities.%','proposals.%','services.%',
            'sales.%','contracts.%','projects.%','campaigns.%','deliverables.%','briefings.%','service.%','tickets.%',
            'tasks.%','agenda.%','interactions.%','customer_success.%','finance.read','goals.%','reports.%',
            'automations.read','integrations.read','attachments.%','users.read','settings.read','ai.use']),
    ('comercial','Comercial','Leads, clientes, negociações e tarefas próprias',
      array['dashboard.read','leads.read','leads.create','leads.update','companies.read','companies.create','companies.update',
            'contacts.read','contacts.create','contacts.update','pipeline.read','opportunities.read','opportunities.create',
            'opportunities.update','proposals.read','proposals.create','proposals.update','services.read','sales.read',
            'sales.create','tasks.read','tasks.create','tasks.update','agenda.read','agenda.create','agenda.update',
            'interactions.read','interactions.create','goals.read','attachments.read','attachments.create','users.read','ai.use']),
    ('atendimento','Atendimento','Clientes, atendimentos, tickets e histórico',
      array['dashboard.read','companies.read','contacts.read','contacts.create','contacts.update','service.read','service.create',
            'service.update','service.read_all','tickets.read','tickets.create','tickets.update','tickets.read_all',
            'tasks.read','tasks.create','tasks.update','agenda.read','agenda.create','agenda.update','interactions.read',
            'interactions.create','projects.read','deliverables.read','attachments.read','attachments.create','users.read','ai.use']),
    ('customer_success','Customer Success','Carteira, Health Score, retenção e acompanhamento',
      array['dashboard.read','companies.read','companies.update','contacts.read','contacts.create','contacts.update',
            'customer_success.%','tasks.read','tasks.create','tasks.update','agenda.read','agenda.create','agenda.update',
            'interactions.read','interactions.create','tickets.read','tickets.read_all','projects.read','deliverables.read',
            'campaigns.read','reports.read','attachments.read','attachments.create','users.read','ai.use']),
    ('financeiro','Financeiro','Dados financeiros autorizados',
      array['dashboard.read','companies.read','contacts.read','finance.read','finance.create','finance.update','sales.read',
            'contracts.read','contracts.create','contracts.update','services.read','reports.read','reports.export',
            'attachments.read','attachments.create','users.read','tasks.read','tasks.create','tasks.update',
            'agenda.read','agenda.create','agenda.update'])
  ) as x(key, name, description, patterns)
  loop
    insert into public.roles (organization_id, key, name, description, is_system)
    values (p_org, r.key, r.name, r.description, true) returning id into v_role;
    insert into public.role_permissions (organization_id, role_id, permission_key)
    select p_org, v_role, p.key from public.permissions p
    where exists (select 1 from unnest(r.patterns) pat where p.key like pat);
  end loop;

  insert into public.pipeline_stages (organization_id, name, position, probability, is_won, is_lost) values
    (p_org,'Novo lead',1,5,false,false), (p_org,'Primeiro contato',2,10,false,false),
    (p_org,'Qualificação',3,20,false,false), (p_org,'Diagnóstico',4,35,false,false),
    (p_org,'Proposta enviada',5,50,false,false), (p_org,'Negociação',6,65,false,false),
    (p_org,'Aguardando aprovação',7,80,false,false), (p_org,'Venda concluída',8,100,true,false),
    (p_org,'Venda perdida',9,0,false,true);
end $$;

-- Cria a primeira organização e o administrador. Somente o servidor (service_role).
create or replace function public.bootstrap_organization(
  p_name text, p_slug text, p_user_id uuid, p_full_name text, p_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
  v_role uuid;
begin
  if exists (select 1 from public.organizations) then
    raise exception 'A organização inicial já foi configurada' using errcode = 'P0001';
  end if;
  insert into public.organizations (name, slug) values (p_name, p_slug) returning id into v_org;
  perform private.seed_organization(v_org);
  select id into v_role from public.roles where organization_id = v_org and key = 'admin';
  insert into public.profiles (id, organization_id, role_id, full_name, email)
  values (p_user_id, v_org, v_role, p_full_name, p_email);
  return v_org;
end $$;
revoke execute on function public.bootstrap_organization(text,text,uuid,text,text) from public, anon, authenticated;
grant execute on function public.bootstrap_organization(text,text,uuid,text,text) to service_role;

create or replace function public.is_bootstrapped()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organizations)
$$;
grant execute on function public.is_bootstrapped() to anon, authenticated;

-- Cria perfil de novo colaborador. Chamado pelo servidor após validar a permissão do solicitante.
create or replace function public.create_member_profile(
  p_actor uuid, p_user_id uuid, p_role_key text, p_full_name text, p_email text, p_team uuid, p_job_title text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
  v_role uuid;
begin
  select organization_id into v_org from public.profiles where id = p_actor and is_active;
  if v_org is null or not exists (
    select 1 from public.profiles p join public.role_permissions rp on rp.role_id = p.role_id
    where p.id = p_actor and rp.permission_key = 'users.create') then
    raise exception 'Sem permissão para criar usuários' using errcode = '42501';
  end if;
  select id into v_role from public.roles where organization_id = v_org and key = p_role_key;
  if v_role is null then raise exception 'Papel inválido' using errcode = '22023'; end if;
  insert into public.profiles (id, organization_id, role_id, team_id, full_name, email, job_title)
  values (p_user_id, v_org, v_role, p_team, p_full_name, p_email, p_job_title);
end $$;
revoke execute on function public.create_member_profile(uuid,uuid,text,text,text,uuid,text) from public, anon, authenticated;
grant execute on function public.create_member_profile(uuid,uuid,text,text,text,uuid,text) to service_role;

-- ---------------- Storage: documentos protegidos por organização ----------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('attachments', 'attachments', false, 20971520)
on conflict (id) do nothing;

create policy "attachments_read" on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select private.current_org_id())::text
         and (select private.has_perm('attachments.read')));
create policy "attachments_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select private.current_org_id())::text
         and (select private.has_perm('attachments.create')));
create policy "attachments_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select private.current_org_id())::text
         and (select private.has_perm('attachments.delete')));
