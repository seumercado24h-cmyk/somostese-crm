-- =====================================================================
-- 0007 Marca por organização (base do whitelabel) e funil editável.
-- Sem marca configurada, o sistema usa a identidade padrão da TESE.
-- =====================================================================

alter table public.organizations
  add column branding jsonb not null default '{}'::jsonb,
  add column custom_domain text unique check (custom_domain is null or custom_domain ~ '^[a-z0-9.-]{4,253}$');

-- Marca pública (tela de login, PWA): só campos visuais, nunca dados internos.
-- Escolhe a organização pelo domínio; numa instalação de uma organização só, usa ela.
create or replace function public.public_branding(p_host text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select jsonb_build_object('name', o.name) || (o.branding - 'internal')
       from public.organizations o where o.custom_domain = lower(p_host) limit 1),
    (select jsonb_build_object('name', o.name) || (o.branding - 'internal')
       from public.organizations o where (select count(*) from public.organizations) = 1 limit 1),
    '{}'::jsonb);
$$;
revoke execute on function public.public_branding(text) from public;
grant execute on function public.public_branding(text) to anon, authenticated;

-- Logos ficam num bucket público (aparecem antes do login), uma pasta por organização.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('branding', 'branding', true, 1048576, array['image/png','image/webp','image/jpeg'])
on conflict (id) do nothing;

create policy "branding_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'branding' and (storage.foldername(name))[1] = (select private.current_org_id())::text
              and (select private.has_perm('settings.update')));
create policy "branding_update" on storage.objects for update to authenticated
  using (bucket_id = 'branding' and (storage.foldername(name))[1] = (select private.current_org_id())::text
         and (select private.has_perm('settings.update')));
create policy "branding_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'branding' and (storage.foldername(name))[1] = (select private.current_org_id())::text
         and (select private.has_perm('settings.update')));

-- ---------------- Funil editável ----------------
-- Reordena etapas abertas trocando posições (a unicidade da posição impede troca direta).
create or replace function public.move_pipeline_stage(p_stage uuid, p_direction int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org_id();
  v_cur public.pipeline_stages;
  v_other public.pipeline_stages;
begin
  if v_org is null or not private.has_perm('pipeline.update') then
    raise exception 'Sem permissão para editar o funil' using errcode = '42501';
  end if;
  select * into v_cur from public.pipeline_stages where id = p_stage and organization_id = v_org;
  if not found or v_cur.is_won or v_cur.is_lost then raise exception 'Etapa inválida' using errcode = 'P0002'; end if;
  if p_direction < 0 then
    select * into v_other from public.pipeline_stages where organization_id = v_org and not is_won and not is_lost and position < v_cur.position order by position desc limit 1;
  else
    select * into v_other from public.pipeline_stages where organization_id = v_org and not is_won and not is_lost and position > v_cur.position order by position limit 1;
  end if;
  if not found then return; end if;
  update public.pipeline_stages set position = -1 where id = v_cur.id;
  update public.pipeline_stages set position = v_cur.position where id = v_other.id;
  update public.pipeline_stages set position = v_other.position where id = v_cur.id;
end $$;
revoke execute on function public.move_pipeline_stage(uuid, int) from public, anon;
grant execute on function public.move_pipeline_stage(uuid, int) to authenticated;

-- Nova etapa aberta entra antes das etapas de ganho/perda.
create or replace function public.add_pipeline_stage(p_name text, p_probability int)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid := private.current_org_id();
  v_pos int;
  v_id uuid;
  r record;
begin
  if v_org is null or not private.has_perm('pipeline.create') then
    raise exception 'Sem permissão para editar o funil' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Informe o nome da etapa' using errcode = '22023'; end if;
  if p_probability is null or p_probability < 0 or p_probability > 100 then raise exception 'Probabilidade entre 0 e 100' using errcode = '22023'; end if;
  select coalesce(max(position), 0) + 1 into v_pos from public.pipeline_stages where organization_id = v_org and not is_won and not is_lost;
  -- Empurra ganho/perda uma posição para frente (do fim para o começo, sem colidir).
  for r in select id, position from public.pipeline_stages where organization_id = v_org and position >= v_pos order by position desc loop
    update public.pipeline_stages set position = r.position + 1 where id = r.id;
  end loop;
  insert into public.pipeline_stages (organization_id, name, position, probability)
  values (v_org, trim(p_name), v_pos, p_probability) returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.add_pipeline_stage(text, int) from public, anon;
grant execute on function public.add_pipeline_stage(text, int) to authenticated;
