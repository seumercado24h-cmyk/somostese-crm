-- 0009 Atendimento, tickets e agenda (Fase 3, bloco 3).

-- ---------------- Tickets ----------------
-- Prazo (SLA) padrão pela prioridade quando não informado; datas de resolução coerentes com o status.
create or replace function private.ticket_defaults()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.due_at is null then
    new.due_at := new.opened_at + case new.priority
      when 'critica' then interval '4 hours' when 'alta' then interval '1 day'
      when 'media' then interval '2 days' else interval '5 days' end;
  end if;
  if new.status in ('resolvido','encerrado') then
    new.resolved_at := coalesce(case when tg_op = 'UPDATE' and old.status in ('resolvido','encerrado') then old.resolved_at end, now());
    if coalesce(btrim(new.solution), '') = '' then
      raise exception 'Descreva a solução para resolver o ticket' using errcode = 'P0001';
    end if;
  else
    new.resolved_at := null;
  end if;
  return new;
end $$;
drop trigger if exists c_ticket_defaults on public.tickets;
create trigger c_ticket_defaults before insert or update on public.tickets for each row execute function private.ticket_defaults();

-- Histórico do ticket (comentários e mudanças de status).
create table if not exists public.ticket_notes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  kind text not null default 'comentario' check (kind in ('comentario','status')),
  body text not null check (char_length(body) between 1 and 4000),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ticket_notes_ticket_idx on public.ticket_notes (ticket_id, created_at);
alter table public.ticket_notes enable row level security;
alter table public.ticket_notes force row level security;
grant select, insert, update, delete on public.ticket_notes to authenticated, service_role;
-- Vê/escreve nota quem vê o ticket (a política do ticket já filtra por responsável).
create policy ticket_notes_select on public.ticket_notes for select to authenticated
  using (organization_id = (select private.current_org_id()) and exists (select 1 from public.tickets t where t.id = ticket_id));
create policy ticket_notes_insert on public.ticket_notes for insert to authenticated
  with check (organization_id = (select private.current_org_id()) and (select private.has_perm('tickets.update'))
    and exists (select 1 from public.tickets t where t.id = ticket_id));
create policy ticket_notes_delete on public.ticket_notes for delete to authenticated
  using (organization_id = (select private.current_org_id()) and created_by = (select auth.uid()));
create trigger a_set_org before insert or update on public.ticket_notes for each row execute function private.set_org_and_author();
create trigger b_same_org_refs before insert or update on public.ticket_notes for each row execute function private.enforce_same_org_refs();
create trigger set_updated_at before update on public.ticket_notes for each row execute function private.set_updated_at();

-- Mudança de status ou responsável vira linha no histórico.
create or replace function private.ticket_log_status()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_from text; v_to text;
begin
  if new.status is distinct from old.status then
    insert into public.ticket_notes (organization_id, ticket_id, kind, body, created_by)
    values (new.organization_id, new.id, 'status', 'Status: ' || old.status || ' → ' || new.status, auth.uid());
  end if;
  if new.assignee_id is distinct from old.assignee_id then
    select full_name into v_from from public.profiles where id = old.assignee_id;
    select full_name into v_to from public.profiles where id = new.assignee_id;
    insert into public.ticket_notes (organization_id, ticket_id, kind, body, created_by)
    values (new.organization_id, new.id, 'status', 'Responsável: ' || coalesce(v_from, 'ninguém') || ' → ' || coalesce(v_to, 'ninguém'), auth.uid());
  end if;
  return null;
end $$;
drop trigger if exists z_ticket_log on public.tickets;
create trigger z_ticket_log after update on public.tickets for each row execute function private.ticket_log_status();

-- ---------------- Atendimento (conversas) ----------------
create sequence if not exists public.conversation_protocol_seq;
grant usage, select on sequence public.conversation_protocol_seq to authenticated, service_role;
alter table public.conversations alter column protocol set default 'AT-' || to_char(now(),'YYYYMMDD') || '-' || lpad(nextval('public.conversation_protocol_seq')::text, 5, '0');
update public.conversations set protocol = 'AT-' || to_char(created_at,'YYYYMMDD') || '-' || lpad(nextval('public.conversation_protocol_seq')::text, 5, '0') where protocol is null;

create or replace function private.conversation_defaults()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.sla_due_at is null then
    new.sla_due_at := now() + case new.priority when 'urgente' then interval '30 minutes' when 'alta' then interval '2 hours' when 'media' then interval '4 hours' else interval '1 day' end;
  end if;
  if new.status = 'encerrada' then
    new.closed_at := coalesce(case when tg_op = 'UPDATE' and old.status = 'encerrada' then old.closed_at end, now());
  else
    new.closed_at := null;
    if tg_op = 'UPDATE' then new.satisfaction := null; end if;
  end if;
  return new;
end $$;
drop trigger if exists c_conversation_defaults on public.conversations;
create trigger c_conversation_defaults before insert or update on public.conversations for each row execute function private.conversation_defaults();

-- Mensagem registrada atualiza a conversa: primeira resposta, e de quem é a vez.
create or replace function private.message_to_conversation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.direction = 'saida' then
    update public.conversations set first_response_at = coalesce(first_response_at, new.sent_at),
      status = case when status = 'encerrada' then status else 'aguardando_cliente' end
    where id = new.conversation_id;
  elsif new.direction = 'entrada' then
    update public.conversations set status = 'aguardando_equipe' where id = new.conversation_id;
  else
    update public.conversations set updated_at = now() where id = new.conversation_id;
  end if;
  return null;
end $$;
drop trigger if exists z_message_to_conversation on public.messages;
create trigger z_message_to_conversation after insert on public.messages for each row execute function private.message_to_conversation();
create index if not exists conversations_assignee_idx on public.conversations (assignee_id, status);

-- ---------------- Agenda ----------------
create index if not exists appointments_owner_idx on public.appointments (organization_id, starts_at);
