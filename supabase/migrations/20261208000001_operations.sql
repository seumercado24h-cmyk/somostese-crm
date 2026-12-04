-- 0008 Operação da agência: projetos, tarefas e entregas (Fase 3, bloco 1).

-- Tarefas podem pertencer a um projeto ou a uma entrega.
alter table public.tasks add column if not exists project_id uuid references public.projects(id) on delete cascade;
alter table public.tasks add column if not exists deliverable_id uuid references public.deliverables(id) on delete cascade;
create index if not exists tasks_project_idx on public.tasks (project_id);
create index if not exists tasks_deliverable_idx on public.tasks (deliverable_id);
create index if not exists deliverables_project_idx on public.deliverables (project_id, status);
create index if not exists projects_company_idx on public.projects (organization_id, status);

alter table public.deliverables add column if not exists description text;
alter table public.deliverables add column if not exists link_url text check (link_url is null or link_url ~ '^https?://');
alter table public.deliverables add column if not exists revision_count int not null default 0 check (revision_count >= 0);

-- Datas de conclusão sempre coerentes com o status.
create or replace function private.ops_status_dates()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'tasks' then
    if new.status = 'concluida' then new.completed_at := coalesce(case when tg_op = 'UPDATE' and old.status = 'concluida' then old.completed_at end, now());
    else new.completed_at := null; end if;
  elsif tg_table_name = 'projects' then
    if new.status = 'concluido' then new.completed_at := coalesce(case when tg_op = 'UPDATE' and old.status = 'concluido' then old.completed_at end, now());
    else new.completed_at := null; end if;
    if new.due_date is not null and new.start_date is not null and new.due_date < new.start_date then
      raise exception 'O prazo não pode ser antes do início' using errcode = 'P0001';
    end if;
  elsif tg_table_name = 'deliverables' then
    if new.status = 'entregue' then new.delivered_at := coalesce(case when tg_op = 'UPDATE' and old.status = 'entregue' then old.delivered_at end, now());
    else new.delivered_at := null; end if;
    if tg_op = 'UPDATE' and new.status = 'ajustes' and old.status is distinct from 'ajustes' then
      new.revision_count := old.revision_count + 1;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists c_status_dates on public.tasks;
drop trigger if exists c_status_dates on public.projects;
drop trigger if exists c_status_dates on public.deliverables;
create trigger c_status_dates before insert or update on public.tasks for each row execute function private.ops_status_dates();
create trigger c_status_dates before insert or update on public.projects for each row execute function private.ops_status_dates();
create trigger c_status_dates before insert or update on public.deliverables for each row execute function private.ops_status_dates();

-- Tarefa de projeto herda a empresa do projeto; entrega herda empresa do projeto.
create or replace function private.ops_inherit_company()
returns trigger language plpgsql set search_path = '' as $$
declare v_company uuid;
begin
  if new.project_id is not null then
    select company_id into v_company from public.projects where id = new.project_id;
    if tg_table_name = 'deliverables' and v_company is distinct from new.company_id then
      raise exception 'A entrega precisa ser da mesma empresa do projeto' using errcode = 'P0001';
    end if;
    if tg_table_name = 'tasks' then new.company_id := v_company; end if;
  end if;
  return new;
end $$;
drop trigger if exists c_inherit_company on public.tasks;
drop trigger if exists c_inherit_company on public.deliverables;
create trigger c_inherit_company before insert or update on public.tasks for each row execute function private.ops_inherit_company();
create trigger c_inherit_company before insert or update on public.deliverables for each row execute function private.ops_inherit_company();

-- Aprovação do cliente registrada: atualiza a entrega.
create or replace function private.apply_approval()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('aprovado','reprovado') then
    new.decided_at := coalesce(new.decided_at, now());
  else
    new.decided_at := null;
  end if;
  return new;
end $$;
create or replace function private.approval_to_deliverable()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'aprovado' then
    update public.deliverables set status = 'aprovado' where id = new.deliverable_id and status not in ('aprovado','entregue');
  elsif new.status = 'reprovado' then
    update public.deliverables set status = 'ajustes' where id = new.deliverable_id and status <> 'entregue';
  elsif new.status = 'pendente' then
    update public.deliverables set status = 'aguardando_aprovacao' where id = new.deliverable_id and status in ('a_fazer','em_producao','em_revisao','ajustes');
  end if;
  return null;
end $$;
drop trigger if exists c_apply_approval on public.approvals;
drop trigger if exists z_approval_to_deliverable on public.approvals;
create trigger c_apply_approval before insert or update on public.approvals for each row execute function private.apply_approval();
create trigger z_approval_to_deliverable after insert or update of status on public.approvals for each row execute function private.approval_to_deliverable();
