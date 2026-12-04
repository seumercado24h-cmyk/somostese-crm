import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard, UserPlus, Building2, BadgeCheck, Contact, KanbanSquare, FileText, ShoppingBag, Package,
  FileSignature, FolderKanban, Megaphone, PackageCheck, ClipboardList, Headset, LifeBuoy, HeartPulse, Briefcase,
  CalendarDays, ListChecks, Wallet, BarChart3, Workflow, Sparkles, Settings,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Permissão necessária para ver o item. */
  permission: string;
  /** Fase da especificação em que o módulo é entregue. */
  phase: number;
  description: string;
};

export type NavGroup = { label: string; items: NavItem[] };

export const navigation: NavGroup[] = [
  {
    label: "Visão geral",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, permission: "dashboard.read", phase: 1, description: "Indicadores executivos da operação." },
    ],
  },
  {
    label: "Comercial",
    items: [
      { href: "/leads", label: "Leads", icon: UserPlus, permission: "leads.read", phase: 2, description: "Central de prospecção: cadastro, distribuição, follow-up e conversão de leads." },
      { href: "/companies", label: "Empresas", icon: Building2, permission: "companies.read", phase: 2, description: "Base de empresas, com dados cadastrais e classificação comercial." },
      { href: "/clients", label: "Clientes", icon: BadgeCheck, permission: "companies.read", phase: 2, description: "Clientes ativos com perfil 360º: serviços, contratos, histórico e saúde." },
      { href: "/contacts", label: "Contatos", icon: Contact, permission: "contacts.read", phase: 2, description: "Pessoas de contato das empresas e responsáveis autorizados." },
      { href: "/opportunities", label: "Funil comercial", icon: KanbanSquare, permission: "opportunities.read", phase: 2, description: "Kanban de negociações com etapas, valores, probabilidade e previsão de receita." },
      { href: "/proposals", label: "Propostas", icon: FileText, permission: "proposals.read", phase: 2, description: "Propostas comerciais com itens do catálogo de serviços." },
      { href: "/sales", label: "Vendas", icon: ShoppingBag, permission: "sales.read", phase: 2, description: "Vendas confirmadas por vendedor e período." },
      { href: "/services", label: "Serviços e pacotes", icon: Package, permission: "services.read", phase: 2, description: "Catálogo de serviços da agência, preços, custos e planos mensais." },
      { href: "/contracts", label: "Contratos", icon: FileSignature, permission: "contracts.read", phase: 2, description: "Contratos, vigências, renovações e fees recorrentes." },
    ],
  },
  {
    label: "Operação",
    items: [
      { href: "/projects", label: "Projetos", icon: FolderKanban, permission: "projects.read", phase: 3, description: "Projetos por cliente, responsáveis e prazos." },
      { href: "/campaigns", label: "Campanhas", icon: Megaphone, permission: "campaigns.read", phase: 3, description: "Campanhas e métricas de resultado por plataforma." },
      { href: "/deliverables", label: "Entregas", icon: PackageCheck, permission: "deliverables.read", phase: 3, description: "Entregas, revisões e aprovações do cliente." },
      { href: "/briefings", label: "Briefings", icon: ClipboardList, permission: "briefings.read", phase: 3, description: "Briefings de projetos e campanhas." },
      { href: "/service", label: "Atendimento", icon: Headset, permission: "service.read", phase: 3, description: "Caixa de entrada unificada, filas, SLA e histórico por cliente." },
      { href: "/tickets", label: "Tickets", icon: LifeBuoy, permission: "tickets.read", phase: 3, description: "Solicitações com protocolo, prioridade, prazo e alertas de vencimento." },
    ],
  },
  {
    label: "Relacionamento",
    items: [
      { href: "/customer-success", label: "Customer Success", icon: HeartPulse, permission: "customer_success.read", phase: 4, description: "Jornada do cliente, Health Score, riscos e planos de ação." },
      { href: "/portfolio", label: "Carteira", icon: Briefcase, permission: "customer_success.read", phase: 4, description: "Gestão de carteira: receita, clientes em risco e sem acompanhamento." },
    ],
  },
  {
    label: "Gestão",
    items: [
      { href: "/agenda", label: "Agenda", icon: CalendarDays, permission: "agenda.read", phase: 3, description: "Agenda diária, semanal e mensal com reuniões, visitas e follow-ups." },
      { href: "/tasks", label: "Tarefas", icon: ListChecks, permission: "tasks.read", phase: 3, description: "Tarefas individuais e compartilhadas com alertas de atraso." },
      { href: "/finance", label: "Financeiro", icon: Wallet, permission: "finance.read", phase: 4, description: "Fees recorrentes, faturas e comissões." },
      { href: "/reports", label: "Relatórios", icon: BarChart3, permission: "reports.read", phase: 5, description: "Relatórios de vendas, conversão, MRR, churn, SLA e equipe, com exportação." },
      { href: "/automations", label: "Automações", icon: Workflow, permission: "automations.read", phase: 5, description: "Regras com gatilhos e ações, com histórico de execuções." },
      { href: "/ai", label: "Inteligência artificial", icon: Sparkles, permission: "ai.use", phase: 5, description: "Resumos, sugestões e análises sobre os dados autorizados do CRM." },
      { href: "/settings", label: "Configurações", icon: Settings, permission: "settings.read", phase: 1, description: "Organização, usuários, equipes, metas e segurança." },
    ],
  },
];

export const allNavItems = navigation.flatMap((g) => g.items);

export function findNavItem(pathname: string) {
  return allNavItems
    .filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

/** Itens visíveis no menu inferior do celular. */
export const mobilePrimary = ["/dashboard", "/leads", "/opportunities", "/tasks"];
