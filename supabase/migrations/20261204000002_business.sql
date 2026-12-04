-- =====================================================================
-- 0002 Entidades de negócio (todas as fases). Toda tabela possui
-- organization_id; RLS e triggers são aplicados na migração 0003.
-- =====================================================================

-- Macro mental: id, organization_id, created_by, created_at, updated_at.

-- ---------------- Comercial ----------------
create table public.services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  category text,
  description text,
  billing_type text not null default 'mensal' check (billing_type in ('mensal','unico','hora')),
  price numeric(14,2) not null default 0 check (price >= 0),
  cost numeric(14,2) not null default 0 check (cost >= 0),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table public.service_packages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  description text,
  monthly_price numeric(14,2) not null default 0 check (monthly_price >= 0),
  setup_price numeric(14,2) not null default 0 check (setup_price >= 0),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table public.service_package_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  package_id uuid not null references public.service_packages(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete restrict,
  quantity numeric(10,2) not null default 1 check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (package_id, service_id)
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  legal_name text not null check (char_length(legal_name) between 2 and 200),
  trade_name text,
  cnpj text check (cnpj is null or cnpj ~ '^[0-9]{14}$'),
  state_registration text,
  segment text,
  size text check (size in ('mei','micro','pequena','media','grande')),
  street text, number text, district text, city text,
  state char(2) check (state is null or state ~ '^[A-Z]{2}$'),
  zip text check (zip is null or zip ~ '^[0-9]{8}$'),
  website text,
  account_owner_id uuid references public.profiles(id) on delete set null,
  source text,
  status text not null default 'prospect' check (status in ('prospect','cliente','inativo','ex_cliente')),
  classification text check (classification in ('A','B','C')),
  customer_since date,
  churned_at date,
  notes text,
  source_ref text, -- ID de origem (migração Google Sheets)
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index companies_org_cnpj_uq on public.companies (organization_id, cnpj) where cnpj is not null;
create index on public.companies (organization_id, status);
create index on public.companies (account_owner_id);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  full_name text not null check (char_length(full_name) between 2 and 160),
  cpf text check (cpf is null or cpf ~ '^[0-9]{11}$'),
  job_title text,
  phone text, whatsapp text,
  email extensions.citext,
  is_primary boolean not null default false,
  is_authorized boolean not null default false,
  notes text,
  source_ref text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.contacts (organization_id, company_id);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 160),
  company_name text,
  cnpj text check (cnpj is null or cnpj ~ '^[0-9]{14}$'),
  phone text, whatsapp text,
  email extensions.citext,
  source text,
  service_interest_id uuid references public.services(id) on delete set null,
  owner_id uuid references public.profiles(id) on delete set null,
  entered_at timestamptz not null default now(),
  temperature text not null default 'frio' check (temperature in ('frio','morno','quente')),
  priority text not null default 'media' check (priority in ('baixa','media','alta','urgente')),
  status text not null default 'novo' check (status in ('novo','em_contato','qualificado','desqualificado','convertido')),
  converted_company_id uuid references public.companies(id) on delete set null,
  converted_at timestamptz,
  last_contact_at timestamptz,
  notes text,
  source_ref text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'convertido') = (converted_at is not null))
);
create index on public.leads (organization_id, status);
create index on public.leads (organization_id, entered_at);
create index on public.leads (owner_id);

create table public.pipeline_stages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  position int not null,
  probability int not null default 0 check (probability between 0 and 100),
  is_won boolean not null default false,
  is_lost boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, position),
  check (not (is_won and is_lost))
);

create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 200),
  company_id uuid references public.companies(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  lead_id uuid references public.leads(id) on delete set null,
  stage_id uuid not null references public.pipeline_stages(id) on delete restrict,
  owner_id uuid references public.profiles(id) on delete set null,
  amount numeric(14,2) not null default 0 check (amount >= 0),
  recurring_amount numeric(14,2) not null default 0 check (recurring_amount >= 0),
  probability int check (probability between 0 and 100),
  expected_close_date date,
  status text not null default 'aberta' check (status in ('aberta','ganha','perdida')),
  closed_at timestamptz,
  lost_reason text,
  competitors text[] not null default '{}',
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'aberta' or closed_at is not null),
  check (status <> 'perdida' or lost_reason is not null)
);
create index on public.opportunities (organization_id, status);
create index on public.opportunities (stage_id);
create index on public.opportunities (owner_id);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  number int generated always as identity,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  company_id uuid references public.companies(id) on delete set null,
  owner_id uuid references public.profiles(id) on delete set null,
  title text not null,
  status text not null default 'rascunho' check (status in ('rascunho','enviada','aceita','recusada','expirada')),
  valid_until date,
  total_amount numeric(14,2) not null default 0 check (total_amount >= 0),
  sent_at timestamptz, accepted_at timestamptz,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.proposals (organization_id, status);

create table public.proposal_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  proposal_id uuid not null references public.proposals(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  package_id uuid references public.service_packages(id) on delete set null,
  description text not null,
  quantity numeric(10,2) not null default 1 check (quantity > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  discount numeric(14,2) not null default 0 check (discount >= 0),
  total numeric(14,2) generated always as (quantity * unit_price - discount) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  proposal_id uuid references public.proposals(id) on delete set null,
  company_id uuid not null references public.companies(id) on delete restrict,
  seller_id uuid references public.profiles(id) on delete set null,
  amount numeric(14,2) not null check (amount >= 0),
  recurring_amount numeric(14,2) not null default 0 check (recurring_amount >= 0),
  sold_at date not null default current_date,
  status text not null default 'confirmada' check (status in ('confirmada','cancelada')),
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.sales (organization_id, sold_at);
create index on public.sales (seller_id);

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete restrict,
  sale_id uuid references public.sales(id) on delete set null,
  number text,
  title text not null,
  status text not null default 'rascunho' check (status in ('rascunho','ativo','suspenso','encerrado','cancelado')),
  start_date date, end_date date, renewal_date date,
  monthly_value numeric(14,2) not null default 0 check (monthly_value >= 0),
  total_value numeric(14,2) not null default 0 check (total_value >= 0),
  signed_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create unique index contracts_org_number_uq on public.contracts (organization_id, number) where number is not null;

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete restrict,
  contract_id uuid references public.contracts(id) on delete set null,
  package_id uuid references public.service_packages(id) on delete set null,
  description text not null,
  monthly_amount numeric(14,2) not null check (monthly_amount >= 0),
  billing_day int check (billing_day between 1 and 31),
  status text not null default 'ativa' check (status in ('ativa','pausada','cancelada')),
  started_at date not null default current_date,
  cancelled_at date,
  cancel_reason text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'cancelada') = (cancelled_at is not null))
);
create index on public.subscriptions (organization_id, status);

-- ---------------- Operação da agência ----------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete restrict,
  contract_id uuid references public.contracts(id) on delete set null,
  name text not null,
  description text,
  manager_id uuid references public.profiles(id) on delete set null,
  status text not null default 'planejamento' check (status in ('planejamento','em_andamento','pausado','concluido','cancelado')),
  start_date date, due_date date, completed_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete restrict,
  project_id uuid references public.projects(id) on delete set null,
  name text not null,
  platform text not null check (platform in ('meta_ads','google_ads','instagram','tiktok','linkedin','youtube','email','outro')),
  objective text,
  status text not null default 'planejada' check (status in ('planejada','ativa','pausada','encerrada')),
  budget numeric(14,2) check (budget >= 0),
  start_date date, end_date date,
  external_id text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.campaign_metrics (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  metric_date date not null,
  impressions bigint not null default 0 check (impressions >= 0),
  clicks bigint not null default 0 check (clicks >= 0),
  spend numeric(14,2) not null default 0 check (spend >= 0),
  leads int not null default 0 check (leads >= 0),
  conversions int not null default 0 check (conversions >= 0),
  revenue numeric(14,2) not null default 0 check (revenue >= 0),
  source text not null default 'manual' check (source in ('manual','importacao','api')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, metric_date, source)
);

create table public.deliverables (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete restrict,
  project_id uuid references public.projects(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  title text not null,
  type text,
  status text not null default 'a_fazer' check (status in ('a_fazer','em_producao','em_revisao','aguardando_aprovacao','aprovado','ajustes','entregue')),
  assignee_id uuid references public.profiles(id) on delete set null,
  due_date date,
  delivered_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  deliverable_id uuid not null references public.deliverables(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete set null,
  status text not null default 'pendente' check (status in ('pendente','aprovado','reprovado')),
  comments text,
  decided_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.briefings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete restrict,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  content jsonb not null default '{}'::jsonb,
  status text not null default 'rascunho' check (status in ('rascunho','enviado','aprovado')),
  owner_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------- Atendimento ----------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  channel text not null check (channel in ('whatsapp','telefone','email','chat','interno','instagram')),
  subject text,
  status text not null default 'aberta' check (status in ('aberta','aguardando_cliente','aguardando_equipe','encerrada')),
  priority text not null default 'media' check (priority in ('baixa','media','alta','urgente')),
  assignee_id uuid references public.profiles(id) on delete set null,
  protocol text,
  sla_due_at timestamptz,
  first_response_at timestamptz,
  closed_at timestamptz,
  satisfaction int check (satisfaction between 1 and 5),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.conversations (organization_id, status);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  direction text not null check (direction in ('entrada','saida','interna')),
  body text not null,
  sender_profile_id uuid references public.profiles(id) on delete set null,
  sender_contact_id uuid references public.contacts(id) on delete set null,
  external_id text,
  sent_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.messages (conversation_id, sent_at);

create sequence public.ticket_protocol_seq;
create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  protocol text not null default to_char(now(),'YYYYMMDD') || '-' || lpad(nextval('public.ticket_protocol_seq')::text, 6, '0'),
  company_id uuid references public.companies(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  category text not null check (category in ('comercial','financeiro','tecnico','administrativo','contratual','operacional','cancelamento','ativacao','criativo','midia')),
  subject text not null,
  description text,
  assignee_id uuid references public.profiles(id) on delete set null,
  priority text not null default 'media' check (priority in ('baixa','media','alta','critica')),
  status text not null default 'aberto' check (status in ('aberto','em_atendimento','aguardando_cliente','aguardando_terceiro','resolvido','encerrado')),
  opened_at timestamptz not null default now(),
  due_at timestamptz,
  resolved_at timestamptz,
  solution text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, protocol)
);
create index on public.tickets (organization_id, status);

-- ---------------- Agenda, tarefas, histórico ----------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 200),
  description text,
  assignee_id uuid references public.profiles(id) on delete set null,
  company_id uuid references public.companies(id) on delete set null,
  related_type text,
  related_id uuid,
  due_at timestamptz,
  priority text not null default 'media' check (priority in ('baixa','media','alta','urgente')),
  status text not null default 'pendente' check (status in ('pendente','em_andamento','concluida','cancelada')),
  completed_at timestamptz,
  is_shared boolean not null default false,
  recurrence text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.tasks (organization_id, status, due_at);
create index on public.tasks (assignee_id);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  description text,
  type text not null default 'reuniao' check (type in ('reuniao','visita','ligacao','follow_up','prazo','lembrete','gravacao')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text,
  owner_id uuid references public.profiles(id) on delete set null,
  company_id uuid references public.companies(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  recurrence text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);

create table public.interactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid references public.companies(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete set null,
  lead_id uuid references public.leads(id) on delete cascade,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  type text not null check (type in ('ligacao','email','whatsapp','reuniao','nota','visita')),
  summary text not null,
  occurred_at timestamptz not null default now(),
  profile_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.interactions (company_id, occurred_at desc);

-- ---------------- Customer Success ----------------
create table public.health_scores (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  score int not null check (score between 0 and 100),
  status text not null check (status in ('verde','amarelo','vermelho')),
  factors jsonb not null default '{}'::jsonb,
  calculated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.health_scores (company_id, calculated_at desc);

create table public.customer_journeys (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  stage text not null check (stage in ('boas_vindas','implantacao','ativacao','acompanhamento_inicial','d30','d90','recorrente','renovacao','expansao','retencao')),
  status text not null default 'em_andamento' check (status in ('em_andamento','concluida','cancelada')),
  owner_id uuid references public.profiles(id) on delete set null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.success_actions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  journey_id uuid references public.customer_journeys(id) on delete set null,
  type text not null check (type in ('preventiva','feedback','plano_acao','expansao','satisfacao','risco')),
  title text not null,
  description text,
  owner_id uuid references public.profiles(id) on delete set null,
  due_date date,
  status text not null default 'pendente' check (status in ('pendente','em_andamento','concluida','cancelada')),
  outcome text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------- Financeiro ----------------
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete restrict,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  contract_id uuid references public.contracts(id) on delete set null,
  number text,
  amount numeric(14,2) not null check (amount >= 0),
  issue_date date,
  due_date date not null,
  status text not null default 'rascunho' check (status in ('rascunho','emitida','paga','vencida','cancelada')),
  paid_at timestamptz,
  payment_source text, -- fonte financeira que confirmou o pagamento
  external_id text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Regra: não considerar paga sem confirmação de fonte financeira.
  check (status <> 'paga' or (paid_at is not null and payment_source is not null))
);
create index on public.invoices (organization_id, status, due_date);

create table public.commissions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete restrict,
  sale_id uuid references public.sales(id) on delete set null,
  invoice_id uuid references public.invoices(id) on delete set null,
  reference_month date not null,
  rate numeric(5,2) check (rate between 0 and 100),
  amount numeric(14,2) not null check (amount >= 0),
  status text not null default 'prevista' check (status in ('prevista','aprovada','paga','cancelada')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade, -- nulo = meta da equipe/organização
  team_id uuid references public.teams(id) on delete cascade,
  metric text not null default 'receita' check (metric in ('receita','vendas')),
  period_start date not null,
  period_end date not null,
  target_value numeric(14,2) not null check (target_value > 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (period_end >= period_start)
);
create index on public.goals (organization_id, period_start);

-- ---------------- Automações, integrações e sistema ----------------
create table public.automation_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  trigger_event text not null,
  conditions jsonb not null default '{}'::jsonb,
  actions jsonb not null default '[]'::jsonb,
  is_active boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  rule_id uuid not null references public.automation_rules(id) on delete cascade,
  status text not null default 'pendente' check (status in ('pendente','executando','sucesso','falha')),
  attempts int not null default 0,
  input jsonb, output jsonb, error text,
  started_at timestamptz, finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  provider text not null check (provider in ('whatsapp_business','meta_ads','google_ads','instagram','google_analytics','email_smtp','ia','notificacoes','agendador_posts','atendimento_externo')),
  status text not null default 'nao_configurada' check (status in ('nao_configurada','conectada','erro','desconectada')),
  config jsonb not null default '{}'::jsonb, -- nunca armazenar segredos aqui
  last_sync_at timestamptz,
  last_error text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, provider)
);

create table public.integration_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  integration_id uuid not null references public.integrations(id) on delete cascade,
  event_type text not null,
  status text not null check (status in ('pendente','sucesso','falha')),
  attempts int not null default 1,
  payload jsonb, error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  link text,
  type text not null default 'info',
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.notifications (profile_id, read_at);

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  entity_type text not null,
  entity_id uuid not null,
  bucket text not null default 'attachments',
  path text not null,
  file_name text not null,
  mime_type text,
  size_bytes bigint check (size_bytes >= 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket, path)
);
create index on public.attachments (entity_type, entity_id);
