-- Testes de segurança e regras do banco. Executa tudo em transação e desfaz no final.
-- Uso: psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/security.test.sql
\set QUIET on
begin;

-- ---------- Preparação (superusuário) ----------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1','admin.a@teste.local'),
  ('00000000-0000-0000-0000-0000000000a2','vend1.a@teste.local'),
  ('00000000-0000-0000-0000-0000000000a3','vend2.a@teste.local'),
  ('00000000-0000-0000-0000-0000000000b1','admin.b@teste.local');

create temp table t_ctx as
select public.bootstrap_organization('Org A','org-a','00000000-0000-0000-0000-0000000000a1','Admin A','admin.a@teste.local') as org_a, null::uuid as org_b;
grant select on t_ctx to authenticated;

do $$
declare v_b uuid; v_a uuid := (select org_a from t_ctx); r uuid;
begin
  -- bootstrap só funciona uma vez
  begin
    perform public.bootstrap_organization('X','x','00000000-0000-0000-0000-0000000000b1','X','x@x.com');
    raise exception 'FALHA: bootstrap executou duas vezes';
  exception when sqlstate 'P0001' then null; end;

  insert into public.organizations (name, slug) values ('Org B','org-b') returning id into v_b;
  perform private.seed_organization(v_b);
  insert into public.profiles (id, organization_id, role_id, full_name, email)
  select '00000000-0000-0000-0000-0000000000b1', v_b, id, 'Admin B', 'admin.b@teste.local' from public.roles where organization_id = v_b and key = 'admin';
  insert into public.profiles (id, organization_id, role_id, full_name, email)
  select '00000000-0000-0000-0000-0000000000a2', v_a, id, 'Vendedor 1', 'vend1.a@teste.local' from public.roles where organization_id = v_a and key = 'comercial';
  insert into public.profiles (id, organization_id, role_id, full_name, email)
  select '00000000-0000-0000-0000-0000000000a3', v_a, id, 'Vendedor 2', 'vend2.a@teste.local' from public.roles where organization_id = v_a and key = 'comercial';

  insert into public.companies (organization_id, legal_name, status, customer_since) values (v_b, 'Cliente da Org B', 'cliente', current_date);
  update t_ctx set org_b = v_b;
  -- contato da Org A apontando para empresa da Org B é recusado
  begin
    insert into public.contacts (organization_id, full_name, company_id)
    values (v_a, 'Contato cruzado', (select id from public.companies where organization_id = v_b limit 1));
    raise exception 'FALHA: aceitou referência entre organizações';
  exception when insufficient_privilege then null; end;
  -- papel de outra organização é recusado
  begin
    update public.profiles set role_id = (select id from public.roles where organization_id = v_b and key='admin')
      where id = '00000000-0000-0000-0000-0000000000a2';
    raise exception 'FALHA: aceitou papel de outra organização';
  exception when insufficient_privilege then null; end;
end $$;

-- ---------- Anônimo ----------
set local role anon;
do $$ begin
  begin
    perform 1 from public.companies;
    raise exception 'FALHA: anônimo leu companies';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- ---------- Admin da Org A ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
do $$
declare v_company uuid; v_other uuid; n int;
begin
  assert (select count(*) from public.companies) = 0, 'FALHA: admin A vê empresa da Org B';
  assert (select count(*) from public.organizations) = 1, 'FALHA: admin A vê outra organização';

  insert into public.companies (legal_name, status, customer_since, cnpj) values ('Cliente A1', 'cliente', current_date - 40, '11222333000181') returning id into v_company;
  assert (select organization_id from public.companies where id = v_company) = (select org_a from t_ctx), 'FALHA: organização não preenchida automaticamente';
  assert (select created_by from public.companies where id = v_company) = '00000000-0000-0000-0000-0000000000a1', 'FALHA: autor não preenchido';

  -- CNPJ duplicado na mesma organização
  begin
    insert into public.companies (legal_name, cnpj) values ('Duplicada', '11222333000181');
    raise exception 'FALHA: aceitou CNPJ duplicado';
  exception when unique_violation then null; end;

  -- inserir em outra organização é bloqueado
  begin
    insert into public.companies (organization_id, legal_name) values ((select org_b from t_ctx), 'Invasão');
    raise exception 'FALHA: inseriu em outra organização';
  exception when insufficient_privilege then null; end;

  -- referência a registro de outra organização é bloqueada
  select id into v_other from public.companies where legal_name = 'Cliente da Org B';
  assert v_other is null, 'FALHA: RLS deveria ocultar a empresa da Org B';

  -- fatura paga sem fonte financeira é recusada
  begin
    insert into public.invoices (company_id, amount, due_date, status, paid_at) values (v_company, 100, current_date, 'paga', now());
    raise exception 'FALHA: aceitou fatura paga sem fonte de confirmação';
  exception when check_violation then null; end;

  -- auditoria registrada e somente leitura
  assert (select count(*) from public.audit_logs where table_name = 'companies' and record_id = v_company::text) = 1, 'FALHA: auditoria não registrada';
  begin
    insert into public.audit_logs (table_name, action) values ('x','INSERT');
    raise exception 'FALHA: usuário inseriu auditoria';
  exception when insufficient_privilege then null; end;

  -- dados para o dashboard
  insert into public.leads (name, owner_id, entered_at) values
    ('Lead 1','00000000-0000-0000-0000-0000000000a2', now()),
    ('Lead 2','00000000-0000-0000-0000-0000000000a2', now()),
    ('Lead 3','00000000-0000-0000-0000-0000000000a3', now());
  update public.leads set status = 'convertido', converted_at = now() where name = 'Lead 1';
  insert into public.sales (company_id, seller_id, amount, sold_at) values
    (v_company, '00000000-0000-0000-0000-0000000000a2', 5000, current_date),
    (v_company, '00000000-0000-0000-0000-0000000000a3', 3000, current_date);
  insert into public.sales (company_id, seller_id, amount, sold_at, status) values (v_company, '00000000-0000-0000-0000-0000000000a3', 9999, current_date, 'cancelada');
  insert into public.subscriptions (company_id, description, monthly_amount, started_at) values (v_company, 'Fee social media', 2500, current_date - 30);
  insert into public.goals (metric, period_start, period_end, target_value) values ('receita', date_trunc('month', current_date)::date, (date_trunc('month', current_date) + interval '1 month - 1 day')::date, 20000);
end $$;

do $$
declare s jsonb := public.dashboard_summary(date_trunc('month', current_date)::date, current_date);
        g jsonb := public.dashboard_goal(current_date);
begin
  assert (s->'cur'->>'revenue')::numeric = 8000, 'FALHA: receita deveria ser 8000 (cancelada excluída), veio ' || (s->'cur'->>'revenue');
  assert (s->'cur'->>'sales_count')::int = 2, 'FALHA: vendas';
  assert (s->'cur'->>'leads_received')::int = 3, 'FALHA: leads recebidos';
  assert (s->'cur'->>'leads_converted')::int = 1, 'FALHA: leads convertidos';
  assert (s->'cur'->>'mrr')::numeric = 2500, 'FALHA: MRR';
  assert (s->'cur'->>'total_clients')::int = 1, 'FALHA: total de clientes (Org B não pode contar)';
  assert (g->>'achieved')::numeric = 8000 and (g->>'remaining')::numeric = 12000, 'FALHA: meta';
  assert (g->>'sales_needed')::int = 3, 'FALHA: vendas necessárias (12000 / ticket médio 4000)';
  assert (select count(*) from public.dashboard_timeseries(current_date - 6, current_date, 'day')) = 7, 'FALHA: série diária';
  assert (select sales_amount from public.dashboard_ranking(date_trunc('month', current_date)::date, current_date)
          where profile_id = '00000000-0000-0000-0000-0000000000a2') = 5000, 'FALHA: ranking';
  assert (select count(*) from public.global_search('Cliente')) = 1, 'FALHA: busca global';
end $$;
reset role;

-- ---------- Comercial (Vendedor 1) ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
do $$
declare n int;
begin
  assert (select count(*) from public.leads) = 2, 'FALHA: comercial deveria ver só os próprios 2 leads';
  delete from public.leads;  -- sem permissão de exclusão: nada é removido
  get diagnostics n = row_count;
  assert n = 0, 'FALHA: comercial excluiu leads';
  assert (select count(*) from public.audit_logs) = 0, 'FALHA: comercial leu auditoria';
  assert (select count(*) from public.invoices) = 0, 'FALHA: comercial leu financeiro';
  begin
    update public.profiles set role_id = (select id from public.roles where key = 'admin') where id = auth.uid();
    raise exception 'FALHA: comercial alterou o próprio papel';
  exception when insufficient_privilege then null; end;
  update public.profiles set phone = '11999990000' where id = auth.uid();
  get diagnostics n = row_count;
  assert n = 1, 'FALHA: usuário não conseguiu editar o próprio telefone';
  update public.profiles set phone = '0' where id = '00000000-0000-0000-0000-0000000000a3';
  get diagnostics n = row_count;
  assert n = 0, 'FALHA: comercial editou perfil de colega';
  begin
    perform public.check_rate_limit('x', 1, 60);
    raise exception 'FALHA: authenticated executou check_rate_limit';
  exception when insufficient_privilege then null; end;
  begin
    perform public.create_member_profile(auth.uid(), auth.uid(), 'admin', 'x', 'x@x.com', null, null);
    raise exception 'FALHA: authenticated executou create_member_profile';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- ---------- Profile inativo perde acesso ----------
select set_config('request.jwt.claims', '', true);
update public.profiles set is_active = false where id = '00000000-0000-0000-0000-0000000000a3';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
do $$ begin
  assert (select count(*) from public.leads) = 0, 'FALHA: usuário inativo vê leads';
  assert (select count(*) from public.companies) = 0, 'FALHA: usuário inativo vê empresas';
end $$;
reset role;

\echo 'OK: todos os testes de segurança do banco passaram'
rollback;
