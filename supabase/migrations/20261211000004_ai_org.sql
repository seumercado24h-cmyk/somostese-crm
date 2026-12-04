-- Fase 5 · IA: preenche a organização no registro de cada análise (o insert vem do app sem organization_id).
drop trigger if exists a_set_org on public.ai_requests;
create trigger a_set_org before insert or update on public.ai_requests for each row execute function private.set_org_and_author();
