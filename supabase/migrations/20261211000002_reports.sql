-- Fase 5 · Central de relatórios. Uma função calcula todos os indicadores do período, respeitando
-- as permissões de quem consulta (security invoker + RLS). Filtros: colaborador, equipe e serviço.

create or replace function public.report_data(
  p_from date, p_to date, p_owner uuid default null, p_team uuid default null, p_service uuid default null, p_bucket text default 'month')
returns jsonb language plpgsql volatile security invoker set search_path = '' as $$
declare
  tz constant text := 'America/Fortaleza';
  v_owners uuid[];
  v_bucket text := case when p_bucket in ('day','week','month','quarter','year') then p_bucket else 'month' end;
  v_today date := (now() at time zone 'America/Fortaleza')::date;
  r_sales jsonb; r_sellers jsonb; r_series jsonb; r_leads jsonb; r_sources jsonb; r_pipeline jsonb; r_forecast jsonb;
  r_clients jsonb; r_health jsonb; r_service jsonb; r_team jsonb; r_services jsonb;
begin
  if not private.has_perm('reports.read') then raise exception 'Sem permissão para relatórios' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 3700 then raise exception 'Período inválido' using errcode = '22023'; end if;
  if p_owner is not null then v_owners := array[p_owner];
  elsif p_team is not null then select coalesce(array_agg(id), '{}') into v_owners from public.profiles where team_id = p_team;
  end if;

  -- Vendas confirmadas no período
  create temp table if not exists _rep_sales (id uuid, seller_id uuid, company_id uuid, amount numeric, recurring numeric, one_time numeric, day date) on commit drop;
  truncate _rep_sales;
  insert into _rep_sales
  select s.id, s.seller_id, s.company_id, s.amount, coalesce(s.recurring_amount, 0), coalesce(s.one_time_amount, 0), (s.sold_at at time zone tz)::date
  from public.sales s
  where s.status = 'confirmada' and (s.sold_at at time zone tz)::date between p_from and p_to
    and (v_owners is null or s.seller_id = any (v_owners))
    and (p_service is null or exists (select 1 from public.proposal_items pi where pi.proposal_id = s.proposal_id and pi.service_id = p_service));

  select jsonb_build_object('quantidade', count(*), 'total', coalesce(sum(amount), 0), 'recorrente', coalesce(sum(recurring), 0),
         'projeto', coalesce(sum(one_time), 0), 'ticket_medio', coalesce(round(avg(amount), 2), 0))
    into r_sales from _rep_sales;

  select coalesce(jsonb_agg(x order by x.total desc), '[]') into r_sellers from (
    select coalesce(p.full_name, 'Sem vendedor') as nome, count(*) as quantidade, sum(s.amount) as total, sum(s.recurring) as recorrente,
           round(avg(s.amount), 2) as ticket_medio
    from _rep_sales s left join public.profiles p on p.id = s.seller_id group by p.full_name) x;

  -- Série por período: vendas, leads e MRR no fim de cada intervalo
  select coalesce(jsonb_agg(x order by x.inicio), '[]') into r_series from (
    select greatest(b::date, p_from) as inicio,
           (select count(*) from _rep_sales s where s.day >= b and s.day < b + ('1 ' || v_bucket)::interval) as vendas,
           (select coalesce(sum(amount), 0) from _rep_sales s where s.day >= b and s.day < b + ('1 ' || v_bucket)::interval) as receita_vendas,
           (select count(*) from public.leads l where (l.entered_at at time zone tz)::date >= b and (l.entered_at at time zone tz)::date < b + ('1 ' || v_bucket)::interval
              and (l.entered_at at time zone tz)::date between p_from and p_to
              and (v_owners is null or l.owner_id = any (v_owners)) and (p_service is null or l.service_interest_id = p_service)) as leads,
           (select coalesce(sum(sb.monthly_amount), 0) from public.subscriptions sb join public.companies c on c.id = sb.company_id
              where sb.status <> 'pausada' and sb.started_at <= least((b + ('1 ' || v_bucket)::interval)::date - 1, v_today, p_to)
                and (sb.cancelled_at is null or sb.cancelled_at > least((b + ('1 ' || v_bucket)::interval)::date - 1, v_today, p_to))
                and (v_owners is null or c.account_owner_id = any (v_owners))) as mrr
    from generate_series(date_trunc(v_bucket, p_from::timestamp), p_to::timestamp, ('1 ' || v_bucket)::interval) b) x;

  -- Leads e conversão
  select jsonb_build_object(
    'recebidos', count(*),
    'convertidos', count(*) filter (where status = 'convertido'),
    'desqualificados', count(*) filter (where status = 'desqualificado'),
    'em_aberto', count(*) filter (where status in ('novo','em_contato','qualificado')),
    'conversao', case when count(*) = 0 then 0 else round(100.0 * count(*) filter (where status = 'convertido') / count(*), 1) end)
    into r_leads
  from public.leads l
  where (l.entered_at at time zone tz)::date between p_from and p_to
    and (v_owners is null or l.owner_id = any (v_owners)) and (p_service is null or l.service_interest_id = p_service);

  select coalesce(jsonb_agg(x order by x.recebidos desc), '[]') into r_sources from (
    select coalesce(nullif(l.source, ''), 'Não informada') as origem, count(*) as recebidos, count(*) filter (where l.status = 'convertido') as convertidos
    from public.leads l
    where (l.entered_at at time zone tz)::date between p_from and p_to
      and (v_owners is null or l.owner_id = any (v_owners)) and (p_service is null or l.service_interest_id = p_service)
    group by 1) x;

  -- Oportunidades abertas e previsão de vendas (valor ponderado pela probabilidade)
  select jsonb_build_object('quantidade', count(*), 'valor', coalesce(sum(o.amount), 0), 'recorrente', coalesce(sum(o.recurring_amount), 0),
         'ponderado', coalesce(round(sum(o.amount * coalesce(o.probability, 0) / 100.0), 2), 0),
         'atrasadas', count(*) filter (where o.expected_close_date < v_today))
    into r_pipeline
  from public.opportunities o where o.status = 'aberta' and (v_owners is null or o.owner_id = any (v_owners));

  select coalesce(jsonb_agg(x order by x.mes nulls first), '[]') into r_forecast from (
    select case when o.expected_close_date is null then null
                when o.expected_close_date < date_trunc('month', v_today) then date_trunc('month', v_today)::date
                else date_trunc('month', o.expected_close_date)::date end as mes,
           count(*) as quantidade, sum(o.amount) as valor, round(sum(o.amount * coalesce(o.probability, 0) / 100.0), 2) as ponderado
    from public.opportunities o where o.status = 'aberta' and (v_owners is null or o.owner_id = any (v_owners))
      and (o.expected_close_date is null or o.expected_close_date < v_today + 190)
    group by 1) x;

  -- Clientes: novos, perdidos, churn, retenção e MRR
  with base as (
    select c.id, c.customer_since, c.churned_at from public.companies c
    where (v_owners is null or c.account_owner_id = any (v_owners)) and (c.customer_since is not null or c.churned_at is not null)
  ), subs as (
    select sb.* from public.subscriptions sb join public.companies c on c.id = sb.company_id
    where (v_owners is null or c.account_owner_id = any (v_owners))
  )
  select jsonb_build_object(
    'novos', (select count(*) from base where customer_since between p_from and p_to),
    'perdidos', (select count(*) from base where churned_at between p_from and p_to),
    'base_inicio', (select count(*) from base where customer_since < p_from and (churned_at is null or churned_at >= p_from)),
    'ativos', (select count(*) from public.companies c where c.status = 'cliente' and (v_owners is null or c.account_owner_id = any (v_owners))),
    'mrr_atual', (select coalesce(sum(monthly_amount), 0) from subs where status = 'ativa'),
    'mrr_novo', (select coalesce(sum(monthly_amount), 0) from subs where started_at between p_from and p_to),
    'mrr_perdido', (select coalesce(sum(monthly_amount), 0) from subs where cancelled_at between p_from and p_to))
    into r_clients;
  r_clients := r_clients || jsonb_build_object(
    'churn', case when (r_clients->>'base_inicio')::int = 0 then 0 else round(100.0 * (r_clients->>'perdidos')::int / (r_clients->>'base_inicio')::int, 1) end);
  r_clients := r_clients || jsonb_build_object('retencao', 100 - (r_clients->>'churn')::numeric);

  select jsonb_build_object('verde', count(*) filter (where h.status = 'verde'), 'amarelo', count(*) filter (where h.status = 'amarelo'),
         'vermelho', count(*) filter (where h.status = 'vermelho'), 'media', coalesce(round(avg(h.score)), 0))
    into r_health
  from (select distinct on (hs.company_id) hs.company_id, hs.score, hs.status from public.health_scores hs
        join public.companies c on c.id = hs.company_id
        where c.status = 'cliente' and (v_owners is null or c.account_owner_id = any (v_owners))
        order by hs.company_id, hs.calculated_at desc) h;

  -- Atendimento e SLA
  select jsonb_build_object(
    'tickets_abertos', (select count(*) from public.tickets t where (t.opened_at at time zone tz)::date between p_from and p_to and (v_owners is null or t.assignee_id = any (v_owners))),
    'tickets_resolvidos', (select count(*) from public.tickets t where (t.resolved_at at time zone tz)::date between p_from and p_to and (v_owners is null or t.assignee_id = any (v_owners))),
    'tickets_no_prazo', (select case when count(*) = 0 then null else round(100.0 * count(*) filter (where t.due_at is null or t.resolved_at <= t.due_at) / count(*), 1) end
                         from public.tickets t where (t.resolved_at at time zone tz)::date between p_from and p_to and (v_owners is null or t.assignee_id = any (v_owners))),
    'horas_resolucao', (select round(avg(extract(epoch from t.resolved_at - t.opened_at) / 3600)::numeric, 1)
                        from public.tickets t where (t.resolved_at at time zone tz)::date between p_from and p_to and (v_owners is null or t.assignee_id = any (v_owners))),
    'atendimentos', (select count(*) from public.conversations c where (c.created_at at time zone tz)::date between p_from and p_to and (v_owners is null or c.assignee_id = any (v_owners))),
    'atendimentos_encerrados', (select count(*) from public.conversations c where (c.closed_at at time zone tz)::date between p_from and p_to and (v_owners is null or c.assignee_id = any (v_owners))),
    'primeira_resposta_no_prazo', (select case when count(*) = 0 then null else round(100.0 * count(*) filter (where c.sla_due_at is null or c.first_response_at <= c.sla_due_at) / count(*), 1) end
                                   from public.conversations c where c.first_response_at is not null and (c.created_at at time zone tz)::date between p_from and p_to and (v_owners is null or c.assignee_id = any (v_owners))),
    'satisfacao', (select round(avg(c.satisfaction), 1) from public.conversations c where c.satisfaction is not null and (c.closed_at at time zone tz)::date between p_from and p_to and (v_owners is null or c.assignee_id = any (v_owners))))
    into r_service;

  -- Desempenho e produtividade da equipe
  select coalesce(jsonb_agg(x order by x.vendas_total desc, x.nome), '[]') into r_team from (
    select p.full_name as nome,
      (select count(*) from public.leads l where l.owner_id = p.id and (l.entered_at at time zone tz)::date between p_from and p_to) as leads,
      (select count(*) from _rep_sales s where s.seller_id = p.id) as vendas,
      (select coalesce(sum(amount), 0) from _rep_sales s where s.seller_id = p.id) as vendas_total,
      (select count(*) from public.tasks t where t.assignee_id = p.id and t.status = 'concluida' and (t.completed_at at time zone tz)::date between p_from and p_to) as tarefas_concluidas,
      (select count(*) from public.tasks t where t.assignee_id = p.id and t.status in ('pendente','em_andamento') and t.due_at < now()) as tarefas_atrasadas,
      (select count(*) from public.tickets t where t.assignee_id = p.id and (t.resolved_at at time zone tz)::date between p_from and p_to) as tickets_resolvidos,
      (select count(*) from public.conversations c where c.assignee_id = p.id and (c.closed_at at time zone tz)::date between p_from and p_to) as atendimentos,
      (select count(*) from public.interactions i where i.profile_id = p.id and (i.occurred_at at time zone tz)::date between p_from and p_to) as interacoes
    from public.profiles p
    where p.is_active and (v_owners is null or p.id = any (v_owners))) x;

  -- Vendas por serviço (itens das propostas das vendas do período)
  select coalesce(jsonb_agg(x order by x.total desc), '[]') into r_services from (
    select coalesce(sv.name, pi.description) as servico, count(distinct s.id) as vendas, sum(pi.total) as total
    from _rep_sales s join public.sales sa on sa.id = s.id
    join public.proposal_items pi on pi.proposal_id = sa.proposal_id
    left join public.services sv on sv.id = pi.service_id
    where p_service is null or pi.service_id = p_service
    group by 1 order by 3 desc limit 15) x;

  return jsonb_build_object('vendas', r_sales, 'vendedores', r_sellers, 'serie', r_series, 'leads', r_leads, 'origens', r_sources,
    'funil', r_pipeline, 'previsao', r_forecast, 'clientes', r_clients, 'saude', r_health, 'atendimento', r_service,
    'equipe', r_team, 'servicos', r_services);
end $$;
revoke all on function public.report_data(date, date, uuid, uuid, uuid, text) from public, anon;
grant execute on function public.report_data(date, date, uuid, uuid, uuid, text) to authenticated;
