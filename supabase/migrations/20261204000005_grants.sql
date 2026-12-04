-- Permissões explícitas da API (projetos novos do Supabase podem não conceder acesso automático
-- a tabelas novas). O acesso real continua limitado pelas políticas de RLS.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema private to service_role;
