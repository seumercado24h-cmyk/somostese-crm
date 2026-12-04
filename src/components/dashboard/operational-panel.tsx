import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { AlarmClock, CalendarClock, Headset, MessageSquareReply, PhoneOff, Rocket, Siren } from "lucide-react";
import { formatInteger } from "@/lib/formatting";
import type { Operational } from "@/modules/reporting/dashboard";
import { cn } from "@/lib/utils";

type Item = { key: keyof Operational; label: string; icon: LucideIcon; href: string; alert?: boolean };
const ITEMS: Item[] = [
  { key: "conversations_open", label: "Atendimentos em andamento", icon: Headset, href: "/service" },
  { key: "conversations_awaiting_reply", label: "Aguardando resposta da equipe", icon: MessageSquareReply, href: "/service", alert: true },
  { key: "tasks_overdue", label: "Tarefas atrasadas", icon: AlarmClock, href: "/tasks", alert: true },
  { key: "onboarding_pending", label: "Implantações pendentes", icon: Rocket, href: "/customer-success" },
  { key: "critical_requests", label: "Solicitações críticas", icon: Siren, href: "/tickets", alert: true },
  { key: "clients_no_recent_contact", label: "Clientes sem contato há 30 dias", icon: PhoneOff, href: "/portfolio", alert: true },
  { key: "due_soon", label: "Pendências vencendo em 48 h", icon: CalendarClock, href: "/tasks" },
];

export function OperationalPanel({ data }: { data: Operational }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
      {ITEMS.map((it) => {
        const v = Number(data[it.key] ?? 0);
        const warn = it.alert && v > 0;
        const Icon = it.icon;
        return (
          <li key={it.key}>
            <Link href={it.href} className="flex items-center gap-3 rounded-[var(--radius-control)] border border-border px-3 py-2.5 transition-colors hover:bg-muted/50">
              <span className={cn("flex size-9 items-center justify-center rounded-lg", warn ? "bg-brand-black" : "bg-brand-cream")}>
                <Icon className={cn("size-[18px]", warn ? "text-brand-orange" : "text-brand-graphite")} strokeWidth={1.8} aria-hidden />
              </span>
              <span className="flex-1 text-sm">{it.label}</span>
              <span className={cn("text-lg font-bold tabular-nums", warn && "text-brand-orange-text")}>{formatInteger(v)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
