-- 0010 Customer Success (Fase 4): saúde do cliente, jornada pelo Método TESE, ações de sucesso.

alter table public.companies add column if not exists is_strategic boolean not null default false;
alter table public.success_actions add column if not exists satisfaction int check (satisfaction between 1 and 5);
alter table public.success_actions add column if not exists reason text;
alter table public.success_actions add column if not exists completed_at timestamptz;
alter table public.customer_journeys add column if not exists due_date date;
alter table public.customer_journeys add column if not exists notes text;
create index if not exists health_scores_company_idx on public.health_scores (company_id, calculated_at desc);
create index if not exists journeys_company_idx on public.customer_journeys (company_id, status);
create index if not exists success_actions_company_idx on public.success_actions (company_id, status);
create index if not exists interactions_company_idx on public.interactions (company_id, occurred_at desc);

-- Último contato real com o cliente: histórico, mensagens de atendimento e compromissos já realizados.
create or replace function public.last_contact_at(p_company uuid)
returns timestamptz language sql stable security invoker set search_path = '' as $$
  select max(x) from (
    select max(occurred_at) as x from public.interactions where company_id = p_company
    union all
    select max(m.sent_at) from public.messages m join public.conversations c on c.id = m.conversation_id
      where c.company_id = p_company and m.direction in ('entrada','saida')
    union all
    select max(starts_at) from public.appointments where company_id = p_company and starts_at <= now()
  ) t
$$;

-- Health Score de 0 a 100 (verde ≥ 70, amarelo 40–69, vermelho < 40). Cada fator vale de 0 a 100 e tem um peso.
create or replace function private.health_factors(p_company uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_last timestamptz; v_days int;
  v_contact int; v_support int; v_complaints int; v_pending int; v_sat int; v_usage int; v_finance int; v_risk int;
  v_open int; v_late int; v_critical int; v_compl int; v_late_tasks int; v_late_dels int; v_avg numeric; v_fb numeric;
  v_active_sub boolean; v_active_proj boolean; v_overdue int; v_has_inv boolean; v_risk_open int;
  v_total numeric;
begin
  v_last := public.last_contact_at(p_company);
  v_days := case when v_last is null then null else extract(day from now() - v_last)::int end;
  v_contact := case when v_days is null then 0 when v_days <= 15 then 100 when v_days <= 30 then 70 when v_days <= 60 then 35 else 0 end;

  select count(*) filter (where status not in ('resolvido','encerrado')),
         count(*) filter (where status not in ('resolvido','encerrado') and due_at < now()),
         count(*) filter (where status not in ('resolvido','encerrado') and priority = 'critica'),
         count(*) filter (where category = 'cancelamento' and opened_at > now() - interval '90 days')
    into v_open, v_late, v_critical, v_compl
    from public.tickets where company_id = p_company;
  v_support := greatest(0, 100 - v_open * 15 - v_late * 25 - v_critical * 25);

  -- Reclamações: tickets de cancelamento, atendimentos mal avaliados e feedbacks negativos nos últimos 90 dias.
  v_compl := v_compl
    + (select count(*) from public.conversations where company_id = p_company and satisfaction <= 2 and closed_at > now() - interval '90 days')
    + (select count(*) from public.success_actions where company_id = p_company and type = 'feedback' and satisfaction <= 2 and created_at > now() - interval '90 days');
  v_complaints := greatest(0, 100 - v_compl * 40);

  select count(*) into v_late_tasks from public.tasks
    where company_id = p_company and status in ('pendente','em_andamento') and due_at < now();
  select count(*) into v_late_dels from public.deliverables
    where company_id = p_company and status not in ('aprovado','entregue') and due_date < (now() at time zone 'America/Fortaleza')::date;
  v_pending := greatest(0, 100 - v_late_tasks * 10 - v_late_dels * 20);

  select avg(satisfaction) into v_avg from public.conversations where company_id = p_company and satisfaction is not null and closed_at > now() - interval '180 days';
  select avg(satisfaction) into v_fb from public.success_actions where company_id = p_company and satisfaction is not null and created_at > now() - interval '180 days';
  v_avg := coalesce((coalesce(v_avg, v_fb) + coalesce(v_fb, v_avg)) / 2, null);
  v_sat := case when v_avg is null then 70 else round((v_avg - 1) * 25)::int end;

  v_active_sub := exists (select 1 from public.subscriptions where company_id = p_company and status = 'ativa');
  v_active_proj := exists (select 1 from public.projects where company_id = p_company and status in ('planejamento','em_andamento'))
    or exists (select 1 from public.campaigns where company_id = p_company and status = 'ativa');
  v_usage := case when v_active_sub and v_active_proj then 100 when v_active_sub or v_active_proj then 60 else 20 end;

  v_has_inv := exists (select 1 from public.invoices where company_id = p_company);
  select count(*) into v_overdue from public.invoices where company_id = p_company and (status = 'vencida' or (status = 'emitida' and due_date < current_date));
  v_finance := case when not v_has_inv then null when v_overdue = 0 then 100 when v_overdue = 1 then 40 else 0 end;

  select count(*) into v_risk_open from public.success_actions where company_id = p_company and type = 'risco' and status in ('pendente','em_andamento');
  v_risk := case when v_risk_open > 0 then 0 else 100 end;

  -- Pesos: contato 20, atendimento 15, reclamações 15, pendências 15, satisfação 15, uso 10, risco 10 (+ financeiro 10 quando houver faturas).
  if v_finance is null then
    v_total := (v_contact*20 + v_support*15 + v_complaints*15 + v_pending*15 + v_sat*15 + v_usage*10 + v_risk*10) / 100.0;
  else
    v_total := (v_contact*18 + v_support*13 + v_complaints*13 + v_pending*13 + v_sat*13 + v_usage*10 + v_risk*10 + v_finance*10) / 100.0;
  end if;

  return jsonb_build_object(
    'score', round(v_total)::int,
    'contato', jsonb_build_object('valor', v_contact, 'dias_sem_contato', v_days),
    'atendimento', jsonb_build_object('valor', v_support, 'tickets_abertos', v_open, 'tickets_atrasados', v_late, 'tickets_criticos', v_critical),
    'reclamacoes', jsonb_build_object('valor', v_complaints, 'quantidade_90d', v_compl),
    'pendencias', jsonb_build_object('valor', v_pending, 'tarefas_atrasadas', v_late_tasks, 'entregas_atrasadas', v_late_dels),
    'satisfacao', jsonb_build_object('valor', v_sat, 'media', round(v_avg, 1)),
    'uso', jsonb_build_object('valor', v_usage, 'fee_ativo', v_active_sub, 'projeto_ou_campanha_ativa', v_active_proj),
    'financeiro', case when v_finance is null then null else jsonb_build_object('valor', v_finance, 'faturas_vencidas', v_overdue) end,
    'risco', jsonb_build_object('valor', v_risk, 'alertas_abertos', v_risk_open)
  );
end $$;

-- Recalcula um cliente (ou todos os clientes ativos da organização) e grava no histórico.
create or replace function public.recalculate_health(p_company uuid default null)
returns int language plpgsql security definer set search_path = '' as $$
declare v_org uuid := private.current_org_id(); r record; f jsonb; s int; n int := 0;
begin
  if v_org is null or not private.has_perm('customer_success.read') then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  for r in select id from public.companies where organization_id = v_org and status = 'cliente' and (p_company is null or id = p_company) loop
    f := private.health_factors(r.id);
    s := (f ->> 'score')::int;
    insert into public.health_scores (organization_id, company_id, score, status, factors, created_by)
    values (v_org, r.id, s, case when s >= 70 then 'verde' when s >= 40 then 'amarelo' else 'vermelho' end, f - 'score', auth.uid());
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.recalculate_health(uuid) from public, anon;
grant execute on function public.recalculate_health(uuid) to authenticated;
revoke all on function private.health_factors(uuid) from public, anon;

-- Jornada pelo Método TESE: ordem das etapas e prazos de referência a partir do início como cliente.
create or replace function private.journey_next(p_stage text)
returns text language sql immutable set search_path = '' as $$
  select case p_stage
    when 'boas_vindas' then 'implantacao' when 'implantacao' then 'ativacao' when 'ativacao' then 'acompanhamento_inicial'
    when 'acompanhamento_inicial' then 'd30' when 'd30' then 'd90' when 'd90' then 'recorrente'
    when 'recorrente' then 'renovacao' when 'renovacao' then 'expansao' when 'expansao' then 'retencao' else null end
$$;
create or replace function private.journey_due(p_stage text, p_since date)
returns date language sql immutable set search_path = '' as $$
  select p_since + case p_stage
    when 'boas_vindas' then 2 when 'implantacao' then 7 when 'ativacao' then 15 when 'acompanhamento_inicial' then 21
    when 'd30' then 30 when 'd90' then 90 when 'recorrente' then 150 when 'renovacao' then 330 when 'expansao' then 360 else 365 end
$$;

-- Empresa virou cliente: começa a jornada em Boas-vindas (se não houver uma em andamento).
create or replace function private.start_journey_on_client()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'cliente' and (tg_op = 'INSERT' or old.status is distinct from 'cliente')
     and not exists (select 1 from public.customer_journeys where company_id = new.id and status = 'em_andamento') then
    insert into public.customer_journeys (organization_id, company_id, stage, owner_id, due_date, created_by)
    values (new.organization_id, new.id, 'boas_vindas', new.account_owner_id,
            private.journey_due('boas_vindas', coalesce(new.customer_since, current_date)), auth.uid());
  end if;
  return null;
end $$;
drop trigger if exists z_start_journey on public.companies;
create trigger z_start_journey after insert or update of status on public.companies for each row execute function private.start_journey_on_client();

-- Avança a jornada: conclui a etapa atual e abre a próxima com prazo de referência.
create or replace function public.advance_journey(p_company uuid, p_notes text default null)
returns text language plpgsql security invoker set search_path = '' as $$
declare j record; v_next text; v_since date;
begin
  if not private.has_perm('customer_success.update') then raise exception 'Sem permissão' using errcode = '42501'; end if;
  select * into j from public.customer_journeys where company_id = p_company and status = 'em_andamento' order by started_at desc limit 1 for update;
  if j is null then raise exception 'Este cliente não tem jornada em andamento' using errcode = 'P0001'; end if;
  update public.customer_journeys set status = 'concluida', completed_at = now(), notes = coalesce(nullif(btrim(p_notes), ''), notes) where id = j.id;
  v_next := private.journey_next(j.stage);
  if v_next is null then return null; end if;
  select coalesce(customer_since, current_date) into v_since from public.companies where id = p_company;
  insert into public.customer_journeys (company_id, stage, owner_id, due_date)
  values (p_company, v_next, j.owner_id, greatest(private.journey_due(v_next, v_since), current_date + 1));
  return v_next;
end $$;
grant execute on function public.advance_journey(uuid, text) to authenticated;

-- Clientes que já eram clientes antes desta fase começam a jornada no Acompanhamento recorrente.
insert into public.customer_journeys (organization_id, company_id, stage, owner_id, due_date)
select c.organization_id, c.id,
       case when coalesce(c.customer_since, current_date) > current_date - 30 then 'boas_vindas' else 'recorrente' end,
       c.account_owner_id, current_date + 7
from public.companies c
where c.status = 'cliente' and not exists (select 1 from public.customer_journeys j where j.company_id = c.id);

-- Data de conclusão das ações de sucesso.
create or replace function private.success_action_dates()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'concluida' then new.completed_at := coalesce(case when tg_op = 'UPDATE' then old.completed_at end, now());
  else new.completed_at := null; end if;
  return new;
end $$;
drop trigger if exists c_success_dates on public.success_actions;
create trigger c_success_dates before insert or update on public.success_actions for each row execute function private.success_action_dates();
