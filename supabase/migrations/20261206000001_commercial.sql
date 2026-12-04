-- =====================================================================
-- 0006 Fase 2 — Comercial: cobrança mensal x projeto nas propostas,
-- conversão de lead e registro de venda em uma única transação.
-- =====================================================================

-- ---------------- Propostas: itens mensais e únicos ----------------
alter table public.proposal_items
  add column billing_type text not null default 'unico' check (billing_type in ('mensal','unico'));

alter table public.proposals
  add column monthly_amount numeric(14,2) not null default 0 check (monthly_amount >= 0),
  add column one_time_amount numeric(14,2) not null default 0 check (one_time_amount >= 0),
  add column contract_months int check (contract_months between 1 and 60),
  add column conditions text;

create or replace function private.recalc_proposal_totals()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_id uuid := coalesce(new.proposal_id, old.proposal_id);
begin
  update public.proposals p set
    monthly_amount  = coalesce((select sum(total) from public.proposal_items where proposal_id = v_id and billing_type = 'mensal'), 0),
    one_time_amount = coalesce((select sum(total) from public.proposal_items where proposal_id = v_id and billing_type = 'unico'), 0),
    total_amount    = coalesce((select sum(total) from public.proposal_items where proposal_id = v_id), 0)
  where p.id = v_id;
  return null;
end $$;

create trigger c_recalc_totals after insert or update or delete on public.proposal_items
  for each row execute function private.recalc_proposal_totals();

alter table public.proposal_items add constraint proposal_items_total_nonneg check (quantity * unit_price - discount >= 0);

-- Vendas: separa valor único e recorrente para o relatório.
alter table public.sales add column one_time_amount numeric(14,2) not null default 0 check (one_time_amount >= 0);

-- Contatos: um contato principal por empresa.
create unique index contacts_one_primary_uq on public.contacts (company_id) where is_primary and company_id is not null;

-- Lead: registra o último contato quando há interação vinculada.
create or replace function private.touch_lead_contact()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.lead_id is not null then
    update public.leads set last_contact_at = greatest(coalesce(last_contact_at, new.occurred_at), new.occurred_at)
    where id = new.lead_id;
  end if;
  return null;
end $$;
create trigger c_touch_lead after insert on public.interactions
  for each row execute function private.touch_lead_contact();

-- ---------------- Conversão de lead ----------------
-- Cria (ou reaproveita pelo CNPJ) a empresa, cria o contato e, se pedido,
-- a negociação na primeira etapa do funil. Tudo ou nada.
create or replace function public.convert_lead(
  p_lead uuid,
  p_create_opportunity boolean,
  p_opportunity_title text,
  p_amount numeric,
  p_recurring numeric
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org_id();
  v_lead public.leads;
  v_company uuid;
  v_contact uuid;
  v_opp uuid;
  v_stage uuid;
begin
  if v_org is null or not private.has_perm('leads.update') or not private.has_perm('companies.create') then
    raise exception 'Sem permissão para converter leads' using errcode = '42501';
  end if;
  select * into v_lead from public.leads where id = p_lead and organization_id = v_org for update;
  if not found then raise exception 'Lead não encontrado' using errcode = 'P0002'; end if;
  if not (private.has_perm('leads.read_all') or v_lead.owner_id = auth.uid() or v_lead.created_by = auth.uid()) then
    raise exception 'Sem permissão para este lead' using errcode = '42501';
  end if;
  if v_lead.status = 'convertido' then raise exception 'Este lead já foi convertido' using errcode = 'P0001'; end if;

  if v_lead.cnpj is not null then
    select id into v_company from public.companies where organization_id = v_org and cnpj = v_lead.cnpj;
  end if;
  if v_company is null then
    insert into public.companies (organization_id, legal_name, trade_name, cnpj, source, account_owner_id, status)
    values (v_org, coalesce(nullif(trim(v_lead.company_name), ''), v_lead.name), nullif(trim(v_lead.company_name), ''),
            v_lead.cnpj, v_lead.source, coalesce(v_lead.owner_id, auth.uid()), 'prospect')
    returning id into v_company;
  end if;

  if private.has_perm('contacts.create') then
    insert into public.contacts (organization_id, company_id, full_name, phone, whatsapp, email, is_primary)
    values (v_org, v_company, v_lead.name, v_lead.phone, v_lead.whatsapp, v_lead.email,
            not exists (select 1 from public.contacts where company_id = v_company and is_primary))
    returning id into v_contact;
  end if;

  if p_create_opportunity then
    if not private.has_perm('opportunities.create') then
      raise exception 'Sem permissão para criar negociações' using errcode = '42501';
    end if;
    select id into v_stage from public.pipeline_stages
      where organization_id = v_org and not is_won and not is_lost order by position offset 1 limit 1;
    if v_stage is null then
      select id into v_stage from public.pipeline_stages where organization_id = v_org and not is_won and not is_lost order by position limit 1;
    end if;
    insert into public.opportunities (organization_id, title, company_id, contact_id, lead_id, stage_id, owner_id, amount, recurring_amount)
    values (v_org, coalesce(nullif(trim(p_opportunity_title), ''), 'Negociação — ' || coalesce(v_lead.company_name, v_lead.name)),
            v_company, v_contact, v_lead.id, v_stage, coalesce(v_lead.owner_id, auth.uid()),
            greatest(coalesce(p_amount, 0), 0), greatest(coalesce(p_recurring, 0), 0))
    returning id into v_opp;
  end if;

  update public.leads set status = 'convertido', converted_at = now(), converted_company_id = v_company where id = v_lead.id;
  return jsonb_build_object('company_id', v_company, 'contact_id', v_contact, 'opportunity_id', v_opp);
end $$;
revoke execute on function public.convert_lead(uuid, boolean, text, numeric, numeric) from public, anon;
grant execute on function public.convert_lead(uuid, boolean, text, numeric, numeric) to authenticated;

-- ---------------- Registro de venda ----------------
-- Registra a venda, fecha a negociação como ganha, aceita a proposta,
-- torna a empresa cliente e, se houver fee mensal, cria contrato e
-- assinatura (base do MRR). Tudo ou nada.
create or replace function public.register_sale(
  p_company uuid,
  p_opportunity uuid,
  p_proposal uuid,
  p_seller uuid,
  p_one_time numeric,
  p_recurring numeric,
  p_sold_at date,
  p_contract_months int,
  p_description text,
  p_notes text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org_id();
  v_sale uuid;
  v_contract uuid;
  v_stage uuid;
  v_title text;
begin
  if v_org is null or not private.has_perm('sales.create') then
    raise exception 'Sem permissão para registrar vendas' using errcode = '42501';
  end if;
  if not exists (select 1 from public.companies where id = p_company and organization_id = v_org) then
    raise exception 'Empresa inválida' using errcode = '42501';
  end if;
  if p_seller is not null and not exists (select 1 from public.profiles where id = p_seller and organization_id = v_org and is_active) then
    raise exception 'Vendedor inválido' using errcode = '42501';
  end if;
  if coalesce(p_one_time, 0) < 0 or coalesce(p_recurring, 0) < 0 or coalesce(p_one_time, 0) + coalesce(p_recurring, 0) <= 0 then
    raise exception 'Informe o valor da venda' using errcode = '22023';
  end if;
  if p_sold_at is null or p_sold_at > current_date + 1 then
    raise exception 'Data da venda inválida' using errcode = '22023';
  end if;

  if p_opportunity is not null then
    if not exists (select 1 from public.opportunities where id = p_opportunity and organization_id = v_org and company_id = p_company) then
      raise exception 'Negociação não pertence a esta empresa' using errcode = '42501';
    end if;
    if exists (select 1 from public.opportunities where id = p_opportunity and status <> 'aberta') then
      raise exception 'Esta negociação já foi encerrada' using errcode = 'P0001';
    end if;
  end if;
  if p_proposal is not null and not exists (select 1 from public.proposals where id = p_proposal and organization_id = v_org and company_id = p_company) then
    raise exception 'Proposta não pertence a esta empresa' using errcode = '42501';
  end if;

  insert into public.sales (organization_id, opportunity_id, proposal_id, company_id, seller_id, amount, one_time_amount, recurring_amount, sold_at, notes)
  values (v_org, p_opportunity, p_proposal, p_company, coalesce(p_seller, auth.uid()),
          coalesce(p_one_time, 0) + coalesce(p_recurring, 0), coalesce(p_one_time, 0), coalesce(p_recurring, 0), p_sold_at, nullif(trim(p_notes), ''))
  returning id into v_sale;

  if p_opportunity is not null then
    select id into v_stage from public.pipeline_stages where organization_id = v_org and is_won order by position limit 1;
    update public.opportunities set status = 'ganha', closed_at = now(), stage_id = coalesce(v_stage, stage_id), probability = 100
    where id = p_opportunity;
  end if;
  if p_proposal is not null then
    update public.proposals set status = 'aceita', accepted_at = coalesce(accepted_at, now()) where id = p_proposal;
  end if;

  update public.companies set status = 'cliente', customer_since = coalesce(customer_since, p_sold_at), churned_at = null
  where id = p_company;

  if coalesce(p_recurring, 0) > 0 then
    v_title := coalesce(nullif(trim(p_description), ''), 'Fee mensal');
    insert into public.contracts (organization_id, company_id, sale_id, title, status, start_date, end_date, renewal_date, monthly_value, total_value)
    values (v_org, p_company, v_sale, v_title, 'ativo', p_sold_at,
            case when p_contract_months is not null then (p_sold_at + make_interval(months => p_contract_months) - interval '1 day')::date end,
            case when p_contract_months is not null then (p_sold_at + make_interval(months => p_contract_months))::date end,
            p_recurring, p_recurring * coalesce(p_contract_months, 1) + coalesce(p_one_time, 0))
    returning id into v_contract;
    insert into public.subscriptions (organization_id, company_id, contract_id, description, monthly_amount, billing_day, status, started_at)
    values (v_org, p_company, v_contract, v_title, p_recurring, least(extract(day from p_sold_at)::int, 28), 'ativa', p_sold_at);
  end if;

  return v_sale;
end $$;
revoke execute on function public.register_sale(uuid, uuid, uuid, uuid, numeric, numeric, date, int, text, text) from public, anon;
grant execute on function public.register_sale(uuid, uuid, uuid, uuid, numeric, numeric, date, int, text, text) to authenticated;

-- Cancelamento de venda: cancela também contrato e assinatura gerados por ela.
create or replace function public.cancel_sale(p_sale uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid := private.current_org_id();
begin
  if v_org is null or not private.has_perm('sales.update') then
    raise exception 'Sem permissão para cancelar vendas' using errcode = '42501';
  end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Informe o motivo do cancelamento' using errcode = '22023'; end if;
  update public.sales set status = 'cancelada', notes = trim(both from coalesce(notes || E'\n', '') || 'Cancelada: ' || trim(p_reason))
  where id = p_sale and organization_id = v_org and status = 'confirmada';
  if not found then raise exception 'Venda não encontrada ou já cancelada' using errcode = 'P0002'; end if;
  update public.subscriptions set status = 'cancelada', cancelled_at = current_date, cancel_reason = trim(p_reason)
  where contract_id in (select id from public.contracts where sale_id = p_sale) and status <> 'cancelada';
  update public.contracts set status = 'cancelado' where sale_id = p_sale and status <> 'cancelado';
end $$;
revoke execute on function public.cancel_sale(uuid, text) from public, anon;
grant execute on function public.cancel_sale(uuid, text) to authenticated;

-- Empresas: Instagram é canal principal para a agência.
alter table public.companies add column instagram text check (instagram is null or char_length(instagram) <= 80);

-- Contrato e cobrança mensal andam juntos: mudar status ou valor do contrato
-- atualiza a assinatura vinculada (fonte do MRR).
create or replace function private.sync_contract_subscription()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status or new.monthly_value is distinct from old.monthly_value then
    if new.status in ('cancelado','encerrado') then
      update public.subscriptions set status = 'cancelada', cancelled_at = coalesce(cancelled_at, current_date),
        cancel_reason = coalesce(cancel_reason, 'Contrato ' || new.status)
      where contract_id = new.id and status <> 'cancelada';
    elsif new.status = 'suspenso' then
      update public.subscriptions set status = 'pausada', monthly_amount = new.monthly_value
      where contract_id = new.id and status <> 'cancelada';
    elsif new.status = 'ativo' then
      update public.subscriptions set status = 'ativa', cancelled_at = null, cancel_reason = null, monthly_amount = new.monthly_value
      where contract_id = new.id;
    end if;
  end if;
  return null;
end $$;
create trigger c_sync_subscription after update on public.contracts
  for each row execute function private.sync_contract_subscription();
