-- =====================================================================
-- 0004 Dashboard e busca global. Funções SECURITY INVOKER: os números
-- respeitam a RLS e as permissões de quem consulta.
-- =====================================================================

create or replace function public.dashboard_summary(p_from date, p_to date)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  v_len int := (p_to - p_from) + 1;
  v_pfrom date := p_from - v_len;
  v_pto date := p_from - 1;
  v_result jsonb := '{}'::jsonb;
  c record;
begin
  if p_to < p_from then raise exception 'Período inválido' using errcode = '22023'; end if;

  for c in select * from (values ('cur', p_from, p_to), ('prev', v_pfrom, v_pto)) as x(k, f, t) loop
    v_result := v_result || jsonb_build_object(c.k, jsonb_build_object(
      'total_clients', (select count(*) from public.companies
                          where customer_since <= c.t and (churned_at is null or churned_at > c.t)),
      'new_clients',   (select count(*) from public.companies where customer_since between c.f and c.t),
      'leads_received',(select count(*) from public.leads where entered_at::date between c.f and c.t),
      'leads_converted',(select count(*) from public.leads where converted_at::date between c.f and c.t),
      'sales_count',   (select count(*) from public.sales where status = 'confirmada' and sold_at between c.f and c.t),
      'revenue',       (select coalesce(sum(amount),0) from public.sales where status = 'confirmada' and sold_at between c.f and c.t),
      'mrr',           (select coalesce(sum(monthly_amount),0) from public.subscriptions
                          where started_at <= c.t and (cancelled_at is null or cancelled_at > c.t)),
      'churned',       (select count(*) from public.companies where churned_at between c.f and c.t),
      'clients_at_start', (select count(*) from public.companies
                          where customer_since < c.f and (churned_at is null or churned_at >= c.f))
    ));
  end loop;

  return v_result || jsonb_build_object('snapshot', jsonb_build_object(
    'tickets_open',    (select count(*) from public.tickets where status in ('aberto','em_atendimento')),
    'tickets_pending', (select count(*) from public.tickets where status in ('aguardando_cliente','aguardando_terceiro')),
    'clients_at_risk', (select count(*) from (
                          select distinct on (company_id) status from public.health_scores
                          order by company_id, calculated_at desc) h where h.status = 'vermelho')
  ), 'period', jsonb_build_object('from', p_from, 'to', p_to, 'prev_from', v_pfrom, 'prev_to', v_pto));
end $$;

create or replace function public.dashboard_timeseries(p_from date, p_to date, p_bucket text)
returns table (bucket date, leads bigint, negotiations bigint, won bigint, lost bigint)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if p_bucket not in ('day','week','month','quarter','year') then
    raise exception 'Agrupamento inválido' using errcode = '22023';
  end if;
  if p_to < p_from then raise exception 'Período inválido' using errcode = '22023'; end if;
  return query
  with b as (
    select generate_series(date_trunc(p_bucket, p_from::timestamp), date_trunc(p_bucket, p_to::timestamp),
                           ('1 ' || p_bucket)::interval)::date as bucket
  )
  select b.bucket,
    (select count(*) from public.leads l where l.entered_at::date between p_from and p_to
       and date_trunc(p_bucket, l.entered_at::date::timestamp)::date = b.bucket),
    (select count(*) from public.opportunities o where o.created_at::date between p_from and p_to
       and date_trunc(p_bucket, o.created_at::date::timestamp)::date = b.bucket),
    (select count(*) from public.opportunities o where o.status = 'ganha' and o.closed_at::date between p_from and p_to
       and date_trunc(p_bucket, o.closed_at::date::timestamp)::date = b.bucket),
    (select count(*) from public.opportunities o where o.status = 'perdida' and o.closed_at::date between p_from and p_to
       and date_trunc(p_bucket, o.closed_at::date::timestamp)::date = b.bucket)
  from b order by b.bucket;
end $$;

create or replace function public.dashboard_ranking(p_from date, p_to date)
returns table (profile_id uuid, full_name text, avatar_url text, sales_count bigint, sales_amount numeric,
               leads_handled bigint, leads_converted bigint, goal_target numeric)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.full_name, p.avatar_url,
    (select count(*) from public.sales s where s.seller_id = p.id and s.status = 'confirmada' and s.sold_at between p_from and p_to),
    (select coalesce(sum(s.amount),0) from public.sales s where s.seller_id = p.id and s.status = 'confirmada' and s.sold_at between p_from and p_to),
    (select count(*) from public.leads l where l.owner_id = p.id and l.entered_at::date between p_from and p_to),
    (select count(*) from public.leads l where l.owner_id = p.id and l.converted_at::date between p_from and p_to),
    (select sum(g.target_value) from public.goals g where g.profile_id = p.id and g.metric = 'receita'
       and g.period_start <= p_to and g.period_end >= p_from)
  from public.profiles p
  where p.is_active
    and (exists (select 1 from public.sales s where s.seller_id = p.id and s.sold_at between p_from and p_to)
      or exists (select 1 from public.leads l where l.owner_id = p.id and l.entered_at::date between p_from and p_to)
      or exists (select 1 from public.goals g where g.profile_id = p.id and g.period_start <= p_to and g.period_end >= p_from))
  order by 5 desc, 4 desc, 2
$$;

create or replace function public.dashboard_operational()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'conversations_open', (select count(*) from public.conversations where status <> 'encerrada'),
    'conversations_awaiting_reply', (select count(*) from public.conversations where status = 'aguardando_equipe'),
    'tasks_overdue', (select count(*) from public.tasks where status in ('pendente','em_andamento') and due_at < now()),
    'onboarding_pending', (select count(*) from public.customer_journeys
                             where status = 'em_andamento' and stage in ('boas_vindas','implantacao','ativacao')),
    'critical_requests', (select count(*) from public.tickets where priority = 'critica' and status not in ('resolvido','encerrado')),
    'clients_no_recent_contact', (select count(*) from public.companies c where c.status = 'cliente'
                             and not exists (select 1 from public.interactions i where i.company_id = c.id
                                             and i.occurred_at > now() - interval '30 days')),
    'due_soon', (select count(*) from public.tasks where status in ('pendente','em_andamento')
                   and due_at between now() and now() + interval '48 hours')
              + (select count(*) from public.tickets where status not in ('resolvido','encerrado')
                   and due_at between now() and now() + interval '48 hours')
  )
$$;

create or replace function public.dashboard_goal(p_ref date)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  g record;
  v_achieved numeric;
  v_avg numeric;
  v_series jsonb;
begin
  select min(period_start) as period_start, max(period_end) as period_end, sum(target_value) as target
    into g
  from public.goals
  where profile_id is null and team_id is null and metric = 'receita'
    and p_ref between period_start and period_end;

  if g.target is null then
    return null;
  end if;

  select coalesce(sum(amount),0), avg(amount) into v_achieved, v_avg
  from public.sales where status = 'confirmada' and sold_at between g.period_start and g.period_end;

  select coalesce(jsonb_agg(jsonb_build_object('date', d::date, 'cumulative', cum) order by d), '[]'::jsonb)
    into v_series
  from (
    select d, (select coalesce(sum(amount),0) from public.sales s
               where s.status = 'confirmada' and s.sold_at between g.period_start and d::date) as cum
    from generate_series(g.period_start::timestamp, least(g.period_end, current_date)::timestamp, interval '1 day') d
  ) x;

  return jsonb_build_object(
    'period_start', g.period_start, 'period_end', g.period_end,
    'target', g.target, 'achieved', v_achieved,
    'remaining', greatest(g.target - v_achieved, 0),
    'sales_needed', case when v_avg is null or v_avg = 0 then null else ceil(greatest(g.target - v_achieved, 0) / v_avg) end,
    'participants', (select count(distinct profile_id) from public.goals
                       where profile_id is not null and period_start <= g.period_end and period_end >= g.period_start),
    'series', v_series
  );
end $$;

create or replace function public.global_search(p_query text)
returns table (kind text, id uuid, title text, subtitle text)
language sql stable security invoker set search_path = '' as $$
  with q as (select '%' || replace(replace(trim(p_query), '%', ''), '_', '') || '%' as pat,
                    regexp_replace(p_query, '\D', '', 'g') as digits)
  (select 'company', c.id, coalesce(c.trade_name, c.legal_name), c.legal_name
     from public.companies c, q
    where c.legal_name ilike q.pat or c.trade_name ilike q.pat or (length(q.digits) >= 4 and c.cnpj like '%' || q.digits || '%')
    limit 8)
  union all
  (select 'contact', ct.id, ct.full_name, coalesce(ct.email::text, ct.phone)
     from public.contacts ct, q
    where ct.full_name ilike q.pat or ct.email::text ilike q.pat
       or (length(q.digits) >= 4 and (regexp_replace(coalesce(ct.phone,''),'\D','','g') like '%' || q.digits || '%'
                                   or regexp_replace(coalesce(ct.whatsapp,''),'\D','','g') like '%' || q.digits || '%'))
    limit 8)
  union all
  (select 'lead', l.id, l.name, l.company_name
     from public.leads l, q
    where l.name ilike q.pat or l.company_name ilike q.pat or l.email::text ilike q.pat
       or (length(q.digits) >= 4 and (l.cnpj like '%' || q.digits || '%'
           or regexp_replace(coalesce(l.phone,''),'\D','','g') like '%' || q.digits || '%'))
    limit 8)
$$;

revoke execute on function public.dashboard_summary(date,date) from public, anon;
revoke execute on function public.dashboard_timeseries(date,date,text) from public, anon;
revoke execute on function public.dashboard_ranking(date,date) from public, anon;
revoke execute on function public.dashboard_operational() from public, anon;
revoke execute on function public.dashboard_goal(date) from public, anon;
revoke execute on function public.global_search(text) from public, anon;
grant execute on function public.dashboard_summary(date,date), public.dashboard_timeseries(date,date,text),
  public.dashboard_ranking(date,date), public.dashboard_operational(), public.dashboard_goal(date),
  public.global_search(text) to authenticated;
