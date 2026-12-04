-- Fase 5 · Automações: regras da especificação com gatilhos, ações, histórico de execuções e retentativas.

alter table public.automation_rules
  add column if not exists rule_key text,
  add column if not exists description text,
  add column if not exists last_run_at timestamptz;
create unique index if not exists automation_rules_org_key on public.automation_rules (organization_id, rule_key);

alter table public.automation_runs
  add column if not exists dedupe_key text,
  add column if not exists entity_type text,
  add column if not exists entity_id uuid;
create unique index if not exists automation_runs_dedupe on public.automation_runs (rule_id, dedupe_key);
create index if not exists automation_runs_rule_created on public.automation_runs (rule_id, created_at desc);

-- Catálogo das regras (exemplos da seção 15 da especificação).
create or replace function private.automation_catalog()
returns table (rule_key text, name text, trigger_event text, conditions jsonb, actions jsonb, description text)
language sql immutable set search_path = '' as $$
  values
  ('lead_distribuir', 'Novo lead: distribuir para um vendedor', 'lead.criado', '{"membros": []}'::jsonb, '["atribuir_responsavel","notificar"]'::jsonb,
   'Lead cadastrado sem responsável recebe um vendedor em rodízio, que é avisado na hora.'),
  ('lead_sem_contato', 'Lead sem contato: gerar alerta', 'agendado', '{"horas": 24}', '["notificar"]',
   'Lead novo ou em contato sem nenhum retorno dentro do prazo gera alerta para o responsável.'),
  ('proposta_followup', 'Proposta enviada: programar follow-up', 'agendado', '{"dias": 3}', '["criar_tarefa"]',
   'Proposta enviada sem resposta depois do prazo vira tarefa de follow-up para o responsável.'),
  ('venda_implantacao', 'Venda concluída: criar processo de implantação', 'venda.confirmada', '{"prazo_dias": 30}', '["criar_projeto","criar_tarefa"]',
   'Venda registrada cria o projeto de implantação e a tarefa de kickoff para o responsável pela conta.'),
  ('cliente_jornada', 'Cliente ativado: iniciar jornada de pós-venda', 'cliente.ativado', '{}', '["iniciar_jornada"]',
   'Empresa que vira cliente entra na jornada pelo Método TESE, começando pelas boas-vindas.'),
  ('d30_tarefa', 'D+30: criar tarefa de acompanhamento', 'agendado', '{}', '["criar_tarefa"]',
   'Quando o cliente chega na etapa D+30 da jornada, o responsável recebe a tarefa de acompanhamento.'),
  ('ticket_atrasado', 'Ticket atrasado: notificar responsável', 'agendado', '{}', '["notificar"]',
   'Ticket aberto com prazo vencido avisa o responsável (ou os gestores, se não houver responsável).'),
  ('health_baixo', 'Health Score baixo: gerar alerta', 'agendado', '{}', '["notificar"]',
   'Cliente com nota vermelha avisa o responsável pela conta, no máximo uma vez por semana.'),
  ('cliente_sem_contato', 'Cliente sem contato: criar tarefa', 'agendado', '{"dias": 30}', '["criar_tarefa"]',
   'Cliente sem nenhum contato registrado no período vira tarefa de contato para o responsável.'),
  ('expansao_notificar', 'Oportunidade de expansão: notificar responsável comercial', 'expansao.registrada', '{}', '["notificar"]',
   'Oportunidade de expansão registrada no Customer Success avisa o responsável comercial da conta.')
$$;

create or replace function private.seed_automations(p_org uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.automation_rules (organization_id, rule_key, name, trigger_event, conditions, actions, description, is_active)
  select p_org, c.rule_key, c.name, c.trigger_event, c.conditions, c.actions, c.description, true
  from private.automation_catalog() c
  on conflict (organization_id, rule_key) do nothing
$$;

create or replace function private.seed_automations_trigger()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.seed_automations(new.id);
  return null;
end $$;
drop trigger if exists z_seed_automations on public.organizations;
create trigger z_seed_automations after insert on public.organizations for each row execute function private.seed_automations_trigger();
select private.seed_automations(id) from public.organizations;

-- ---------------- Utilitários ----------------
create or replace function private.auto_rule(p_org uuid, p_key text)
returns public.automation_rules language sql stable security definer set search_path = '' as $$
  select * from public.automation_rules where organization_id = p_org and rule_key = p_key and is_active
$$;

-- Gestores: quem pode configurar automações. Recebem os avisos quando não há responsável.
create or replace function private.org_managers(p_org uuid)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p join public.role_permissions rp on rp.role_id = p.role_id
  where p.organization_id = p_org and p.is_active and rp.permission_key = 'automations.update'
$$;

create or replace function private.auto_notify(p_org uuid, p_to uuid, p_title text, p_body text, p_link text)
returns int language plpgsql security definer set search_path = '' as $$
declare n int := 0; v uuid;
begin
  if p_to is not null and exists (select 1 from public.profiles where id = p_to and is_active) then
    insert into public.notifications (organization_id, profile_id, title, body, link, type) values (p_org, p_to, p_title, p_body, p_link, 'automacao');
    return 1;
  end if;
  for v in select private.org_managers(p_org) loop
    insert into public.notifications (organization_id, profile_id, title, body, link, type) values (p_org, v, p_title, p_body, p_link, 'automacao');
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function private.auto_task(p_org uuid, p_to uuid, p_title text, p_desc text, p_company uuid, p_due timestamptz, p_type text, p_ref uuid, p_project uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid; v_to uuid := p_to;
begin
  if v_to is null or not exists (select 1 from public.profiles where id = v_to and is_active) then
    select m into v_to from private.org_managers(p_org) m limit 1;
  end if;
  insert into public.tasks (organization_id, title, description, assignee_id, company_id, related_type, related_id, due_at, priority, status, project_id)
  values (p_org, left(p_title, 200), p_desc, v_to, p_company, p_type, p_ref, p_due, 'alta', 'pendente', p_project)
  returning id into v;
  return v;
end $$;

-- 18h no horário de Fortaleza, N dias à frente.
create or replace function private.local_18h(p_days int, p_from date default null)
returns timestamptz language sql stable set search_path = '' as $$
  select ((coalesce(p_from, (now() at time zone 'America/Fortaleza')::date) + p_days)::timestamp + time '18:00') at time zone 'America/Fortaleza'
$$;

-- Registra a execução. Retorna o id, ou null se essa combinação já foi executada (evita duplicar).
create or replace function private.auto_claim(p_rule public.automation_rules, p_key text, p_type text, p_entity uuid, p_input jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  insert into public.automation_runs (organization_id, rule_id, status, attempts, input, dedupe_key, entity_type, entity_id, started_at)
  values (p_rule.organization_id, p_rule.id, 'executando',
          1 + (select count(*) from public.automation_runs where rule_id = p_rule.id and status = 'falha' and input->>'chave' = p_key),
          p_input || jsonb_build_object('chave', p_key), p_key, p_type, p_entity, now())
  on conflict (rule_id, dedupe_key) do nothing
  returning id into v;
  return v;
end $$;

create or replace function private.auto_done(p_run uuid, p_output jsonb)
returns void language sql security definer set search_path = '' as $$
  update public.automation_runs set status = 'sucesso', output = p_output, finished_at = now() where id = p_run
$$;

-- Falha: fica no histórico sem a chave, para a próxima rodada tentar de novo (até 3 vezes).
create or replace function private.auto_fail(p_rule public.automation_rules, p_key text, p_type text, p_entity uuid, p_input jsonb, p_error text)
returns void language sql security definer set search_path = '' as $$
  insert into public.automation_runs (organization_id, rule_id, status, attempts, input, entity_type, entity_id, error, started_at, finished_at)
  values (p_rule.organization_id, p_rule.id, 'falha',
          1 + (select count(*) from public.automation_runs where rule_id = p_rule.id and status = 'falha' and input->>'chave' = p_key),
          p_input || jsonb_build_object('chave', p_key), p_type, p_entity, left(p_error, 1000), now(), now())
$$;

create or replace function private.auto_gave_up(p_rule uuid, p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select count(*) >= 3 from public.automation_runs where rule_id = p_rule and status = 'falha' and input->>'chave' = p_key
$$;

-- ---------------- Regras agendadas ----------------
create or replace function private.run_scan(p_org uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r public.automation_rules; x record; v_run uuid; v_key text; v_n int; v_id uuid;
  v_out jsonb := '{}'; v_count int;
  v_open text[] := array['aberto','em_atendimento','aguardando_cliente','aguardando_terceiro'];
begin
  -- Lead sem contato
  r := private.auto_rule(p_org, 'lead_sem_contato'); v_count := 0;
  if r.id is not null then
    for x in select l.id, l.name, l.owner_id, coalesce(l.last_contact_at, l.entered_at, l.created_at) as t from public.leads l
             where l.organization_id = p_org and l.status in ('novo','em_contato')
               and coalesce(l.last_contact_at, l.entered_at, l.created_at) < now() - make_interval(hours => greatest(1, coalesce((r.conditions->>'horas')::int, 24))) loop
      v_key := x.id || ':' || extract(epoch from x.t)::bigint;
      continue when private.auto_gave_up(r.id, v_key);
      begin
        v_run := private.auto_claim(r, v_key, 'lead', x.id, jsonb_build_object('lead', x.name));
        if v_run is not null then
          v_n := private.auto_notify(p_org, x.owner_id, 'Lead sem contato: ' || x.name,
            'Sem retorno há mais de ' || coalesce(r.conditions->>'horas', '24') || ' horas. Faça o primeiro contato.', '/leads/' || x.id);
          perform private.auto_done(v_run, jsonb_build_object('notificacoes', v_n));
          v_count := v_count + 1;
        end if;
      exception when others then perform private.auto_fail(r, v_key, 'lead', x.id, jsonb_build_object('lead', x.name), sqlerrm);
      end;
    end loop;
    v_out := v_out || jsonb_build_object(r.rule_key, v_count);
  end if;

  -- Proposta enviada sem resposta
  r := private.auto_rule(p_org, 'proposta_followup'); v_count := 0;
  if r.id is not null then
    for x in select p.id, p.number, p.title, p.owner_id, p.company_id, p.sent_at from public.proposals p
             where p.organization_id = p_org and p.status = 'enviada' and p.sent_at is not null
               and p.sent_at < now() - make_interval(days => greatest(1, coalesce((r.conditions->>'dias')::int, 3))) loop
      v_key := x.id || ':' || extract(epoch from x.sent_at)::bigint;
      continue when private.auto_gave_up(r.id, v_key);
      begin
        v_run := private.auto_claim(r, v_key, 'proposta', x.id, jsonb_build_object('proposta', x.title));
        if v_run is not null then
          v_id := private.auto_task(p_org, x.owner_id, 'Follow-up da proposta ' || coalesce(x.number::text || ' · ', '') || x.title,
            'Proposta enviada sem resposta. Ligue ou mande mensagem para saber a decisão do cliente.', x.company_id, private.local_18h(1), 'proposal', x.id);
          perform private.auto_done(v_run, jsonb_build_object('tarefa', v_id));
          v_count := v_count + 1;
        end if;
      exception when others then perform private.auto_fail(r, v_key, 'proposta', x.id, jsonb_build_object('proposta', x.title), sqlerrm);
      end;
    end loop;
    v_out := v_out || jsonb_build_object(r.rule_key, v_count);
  end if;

  -- D+30
  r := private.auto_rule(p_org, 'd30_tarefa'); v_count := 0;
  if r.id is not null then
    for x in select j.id, j.company_id, j.due_date, coalesce(j.owner_id, c.account_owner_id) as owner_id, coalesce(c.trade_name, c.legal_name) as name
             from public.customer_journeys j join public.companies c on c.id = j.company_id
             where j.organization_id = p_org and j.stage = 'd30' and j.status = 'em_andamento' loop
      v_key := x.id::text;
      continue when private.auto_gave_up(r.id, v_key);
      begin
        v_run := private.auto_claim(r, v_key, 'empresa', x.company_id, jsonb_build_object('cliente', x.name));
        if v_run is not null then
          v_id := private.auto_task(p_org, x.owner_id, 'Acompanhamento D+30 com ' || x.name,
            'Revisar os primeiros 30 dias: resultados, entregas e satisfação. Registrar o feedback no Customer Success.',
            x.company_id, private.local_18h(0, greatest(x.due_date, (now() at time zone 'America/Fortaleza')::date)), 'customer_journey', x.id);
          perform private.auto_done(v_run, jsonb_build_object('tarefa', v_id));
          v_count := v_count + 1;
        end if;
      exception when others then perform private.auto_fail(r, v_key, 'empresa', x.company_id, jsonb_build_object('cliente', x.name), sqlerrm);
      end;
    end loop;
    v_out := v_out || jsonb_build_object(r.rule_key, v_count);
  end if;

  -- Ticket atrasado
  r := private.auto_rule(p_org, 'ticket_atrasado'); v_count := 0;
  if r.id is not null then
    for x in select t.id, t.protocol, t.subject, t.assignee_id, t.due_at from public.tickets t
             where t.organization_id = p_org and t.status = any (v_open) and t.due_at < now() loop
      v_key := x.id || ':' || extract(epoch from x.due_at)::bigint;
      continue when private.auto_gave_up(r.id, v_key);
      begin
        v_run := private.auto_claim(r, v_key, 'ticket', x.id, jsonb_build_object('ticket', x.protocol));
        if v_run is not null then
          v_n := private.auto_notify(p_org, x.assignee_id, 'Ticket atrasado: ' || x.protocol, x.subject, '/tickets/' || x.id);
          perform private.auto_done(v_run, jsonb_build_object('notificacoes', v_n));
          v_count := v_count + 1;
        end if;
      exception when others then perform private.auto_fail(r, v_key, 'ticket', x.id, jsonb_build_object('ticket', x.protocol), sqlerrm);
      end;
    end loop;
    v_out := v_out || jsonb_build_object(r.rule_key, v_count);
  end if;

  -- Health Score vermelho (no máximo um aviso por semana por cliente)
  r := private.auto_rule(p_org, 'health_baixo'); v_count := 0;
  if r.id is not null then
    for x in select h.company_id, h.score, c.account_owner_id, coalesce(c.trade_name, c.legal_name) as name
             from (select distinct on (company_id) company_id, score, status from public.health_scores
                   where organization_id = p_org order by company_id, calculated_at desc) h
             join public.companies c on c.id = h.company_id
             where h.status = 'vermelho' and c.status = 'cliente' loop
      v_key := x.company_id || ':' || to_char(now() at time zone 'America/Fortaleza', 'IYYY-IW');
      continue when private.auto_gave_up(r.id, v_key);
      begin
        v_run := private.auto_claim(r, v_key, 'empresa', x.company_id, jsonb_build_object('cliente', x.name, 'nota', x.score));
        if v_run is not null then
          v_n := private.auto_notify(p_org, x.account_owner_id, 'Cliente em risco: ' || x.name,
            'Health Score ' || x.score || '/100. Veja os fatores e monte um plano de ação.', '/customer-success/' || x.company_id);
          perform private.auto_done(v_run, jsonb_build_object('notificacoes', v_n));
          v_count := v_count + 1;
        end if;
      exception when others then perform private.auto_fail(r, v_key, 'empresa', x.company_id, jsonb_build_object('cliente', x.name), sqlerrm);
      end;
    end loop;
    v_out := v_out || jsonb_build_object(r.rule_key, v_count);
  end if;

  -- Cliente sem contato
  r := private.auto_rule(p_org, 'cliente_sem_contato'); v_count := 0;
  if r.id is not null then
    for x in select * from (
               select c.id, c.account_owner_id, coalesce(c.trade_name, c.legal_name) as name, public.last_contact_at(c.id) as last, c.customer_since, c.created_at
               from public.companies c where c.organization_id = p_org and c.status = 'cliente') s
             where coalesce(s.last, s.customer_since::timestamptz, s.created_at)
                   < now() - make_interval(days => greatest(1, coalesce((r.conditions->>'dias')::int, 30))) loop
      v_key := x.id || ':' || coalesce(extract(epoch from x.last)::bigint::text, 'nunca');
      continue when private.auto_gave_up(r.id, v_key);
      begin
        v_run := private.auto_claim(r, v_key, 'empresa', x.id, jsonb_build_object('cliente', x.name));
        if v_run is not null then
          v_id := private.auto_task(p_org, x.account_owner_id, 'Retomar contato com ' || x.name,
            case when x.last is null then 'Nenhum contato registrado com este cliente.'
                 else 'Último contato em ' || to_char(x.last at time zone 'America/Fortaleza', 'DD/MM/YYYY') || '.' end
            || ' Registre a conversa no histórico.', x.id, private.local_18h(1), 'company', x.id);
          perform private.auto_done(v_run, jsonb_build_object('tarefa', v_id));
          v_count := v_count + 1;
        end if;
      exception when others then perform private.auto_fail(r, v_key, 'empresa', x.id, jsonb_build_object('cliente', x.name), sqlerrm);
      end;
    end loop;
    v_out := v_out || jsonb_build_object(r.rule_key, v_count);
  end if;

  update public.automation_rules set last_run_at = now() where organization_id = p_org;
  return v_out;
end $$;
revoke all on function private.run_scan(uuid) from public, anon, authenticated;

-- Executar agora (gestores) e execução automática quando a última rodada tiver mais de 10 minutos.
create or replace function public.run_automations(p_force boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_org uuid := private.current_org_id(); v_last timestamptz;
begin
  if v_org is null then raise exception 'Sem organização' using errcode = '42501'; end if;
  if p_force and not private.has_perm('automations.update') then raise exception 'Sem permissão' using errcode = '42501'; end if;
  select max(last_run_at) into v_last from public.automation_rules where organization_id = v_org;
  if not p_force and v_last is not null and v_last > now() - interval '10 minutes' then
    return jsonb_build_object('executado', false);
  end if;
  return jsonb_build_object('executado', true, 'regras', private.run_scan(v_org));
end $$;
revoke all on function public.run_automations(boolean) from public, anon;
grant execute on function public.run_automations(boolean) to authenticated;

create or replace function private.run_automations_all()
returns void language plpgsql security definer set search_path = '' as $$
declare o record;
begin
  for o in select id from public.organizations loop
    perform private.run_scan(o.id);
  end loop;
end $$;

-- ---------------- Regras por evento ----------------
-- Novo lead sem responsável: rodízio entre os membros escolhidos (ou todos que podem editar leads).
create or replace function private.auto_lead_distribute()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r public.automation_rules; v_members uuid[]; v_last uuid; v_next uuid; v_run uuid;
begin
  if new.owner_id is not null then return new; end if;
  r := private.auto_rule(new.organization_id, 'lead_distribuir');
  if r.id is null then new.owner_id := auth.uid(); return new; end if;
  begin
    select array_agg(p.id order by p.id) into v_members from public.profiles p
    where p.organization_id = new.organization_id and p.is_active
      and (case when jsonb_array_length(coalesce(r.conditions->'membros', '[]')) > 0
                then p.id::text in (select jsonb_array_elements_text(r.conditions->'membros'))
                else exists (select 1 from public.role_permissions rp where rp.role_id = p.role_id and rp.permission_key = 'leads.update') end);
    if v_members is null then new.owner_id := auth.uid(); return new; end if;
    v_last := nullif(r.conditions->>'ultimo', '')::uuid;
    select m into v_next from unnest(v_members) m where v_last is null or m > v_last order by m limit 1;
    v_next := coalesce(v_next, v_members[1]);
    new.owner_id := v_next;
    update public.automation_rules set conditions = conditions || jsonb_build_object('ultimo', v_next) where id = r.id;
    v_run := private.auto_claim(r, new.id::text, 'lead', new.id, jsonb_build_object('lead', new.name));
    if v_run is not null then
      perform private.auto_notify(new.organization_id, v_next, 'Novo lead para você: ' || new.name,
        coalesce(new.company_name || ' · ', '') || coalesce(new.source, 'Origem não informada'), '/leads/' || new.id);
      perform private.auto_done(v_run, jsonb_build_object('responsavel', v_next));
    end if;
  exception when others then
    new.owner_id := auth.uid();
    perform private.auto_fail(r, new.id::text, 'lead', new.id, jsonb_build_object('lead', new.name), sqlerrm);
  end;
  return new;
end $$;
drop trigger if exists c_auto_distribute on public.leads;
create trigger c_auto_distribute before insert on public.leads for each row execute function private.auto_lead_distribute();

-- Venda confirmada: projeto de implantação + tarefa de kickoff.
create or replace function private.auto_sale_onboarding()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r public.automation_rules; v_run uuid; v_proj uuid; v_task uuid; c record; v_owner uuid;
begin
  if new.status <> 'confirmada' or (tg_op = 'UPDATE' and old.status = 'confirmada') then return null; end if;
  r := private.auto_rule(new.organization_id, 'venda_implantacao');
  if r.id is null then return null; end if;
  select id, coalesce(trade_name, legal_name) as name, account_owner_id into c from public.companies where id = new.company_id;
  begin
    v_run := private.auto_claim(r, new.id::text, 'venda', new.id, jsonb_build_object('cliente', c.name));
    if v_run is null then return null; end if;
    v_owner := coalesce(c.account_owner_id, new.seller_id);
    insert into public.projects (organization_id, company_id, name, description, manager_id, status, start_date, due_date)
    values (new.organization_id, new.company_id, left('Implantação · ' || c.name, 160),
            'Criado pela automação de venda concluída: onboarding, acessos, briefing e primeiras entregas.',
            v_owner, 'planejamento', (now() at time zone 'America/Fortaleza')::date,
            (now() at time zone 'America/Fortaleza')::date + greatest(1, coalesce((r.conditions->>'prazo_dias')::int, 30)))
    returning id into v_proj;
    v_task := private.auto_task(new.organization_id, v_owner, 'Kickoff de implantação com ' || c.name,
      'Agendar a reunião de boas-vindas, pedir acessos e preencher o briefing pelo Método TESE.', new.company_id, private.local_18h(2), 'project', v_proj, v_proj);
    perform private.auto_done(v_run, jsonb_build_object('projeto', v_proj, 'tarefa', v_task));
  exception when others then
    perform private.auto_fail(r, new.id::text, 'venda', new.id, jsonb_build_object('cliente', c.name), sqlerrm);
  end;
  return null;
end $$;
drop trigger if exists z_auto_onboarding on public.sales;
create trigger z_auto_onboarding after insert or update of status on public.sales for each row execute function private.auto_sale_onboarding();

-- Cliente ativado: a jornada só começa se a regra estiver ligada, e fica registrada no histórico.
create or replace function private.start_journey_on_client()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r public.automation_rules; v_run uuid; v_j uuid;
begin
  if new.status = 'cliente' and (tg_op = 'INSERT' or old.status is distinct from 'cliente')
     and not exists (select 1 from public.customer_journeys where company_id = new.id and status = 'em_andamento') then
    r := private.auto_rule(new.organization_id, 'cliente_jornada');
    if r.id is null and exists (select 1 from public.automation_rules where organization_id = new.organization_id and rule_key = 'cliente_jornada') then
      return null; -- regra desligada
    end if;
    insert into public.customer_journeys (organization_id, company_id, stage, owner_id, due_date, created_by)
    values (new.organization_id, new.id, 'boas_vindas', new.account_owner_id,
            private.journey_due('boas_vindas', coalesce(new.customer_since, current_date)), auth.uid())
    returning id into v_j;
    if r.id is not null then
      v_run := private.auto_claim(r, v_j::text, 'empresa', new.id, jsonb_build_object('cliente', coalesce(new.trade_name, new.legal_name)));
      if v_run is not null then perform private.auto_done(v_run, jsonb_build_object('jornada', v_j)); end if;
    end if;
  end if;
  return null;
end $$;

-- Oportunidade de expansão registrada: avisa o responsável comercial da conta.
create or replace function private.auto_expansion_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r public.automation_rules; v_run uuid; c record; v_n int;
begin
  if new.type <> 'expansao' then return null; end if;
  r := private.auto_rule(new.organization_id, 'expansao_notificar');
  if r.id is null then return null; end if;
  select coalesce(trade_name, legal_name) as name, account_owner_id into c from public.companies where id = new.company_id;
  begin
    v_run := private.auto_claim(r, new.id::text, 'empresa', new.company_id, jsonb_build_object('cliente', c.name, 'oportunidade', new.title));
    if v_run is not null then
      v_n := private.auto_notify(new.organization_id, c.account_owner_id, 'Oportunidade de expansão: ' || c.name, new.title, '/customer-success/' || new.company_id);
      perform private.auto_done(v_run, jsonb_build_object('notificacoes', v_n));
    end if;
  exception when others then
    perform private.auto_fail(r, new.id::text, 'empresa', new.company_id, jsonb_build_object('cliente', c.name), sqlerrm);
  end;
  return null;
end $$;
drop trigger if exists z_auto_expansion on public.success_actions;
create trigger z_auto_expansion after insert on public.success_actions for each row execute function private.auto_expansion_notify();

-- Execução a cada 15 minutos no servidor (pg_cron). Se a extensão não estiver disponível, o CRM roda as regras
-- sozinho quando alguém abre o sistema (no máximo a cada 10 minutos).
do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'crm-automacoes';
  perform cron.schedule('crm-automacoes', '*/15 * * * *', 'select private.run_automations_all()');
exception when others then
  raise notice 'pg_cron indisponível: %', sqlerrm;
end $$;
