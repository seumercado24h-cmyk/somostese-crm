"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/settings", label: "Organização", perm: "settings.read" },
  { href: "/settings/brand", label: "Marca", perm: "settings.read" },
  { href: "/settings/pipeline", label: "Funil", perm: "pipeline.read" },
  { href: "/settings/users", label: "Usuários e equipes", perm: "users.read" },
  { href: "/settings/goals", label: "Metas", perm: "goals.read" },
  { href: "/settings/profile", label: "Meu perfil", perm: null },
  { href: "/settings/audit", label: "Auditoria", perm: "audit.read" },
];

export function SettingsNav({ permissions }: { permissions: string[] }) {
  const pathname = usePathname();
  const set = new Set(permissions);
  return (
    <nav aria-label="Seções de configurações" className="-mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-border px-1">
      {TABS.filter((t) => !t.perm || set.has(t.perm)).map((t) => {
        const active = pathname === t.href;
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined}
            className={cn("-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium", active ? "border-primary text-foreground" : "border-transparent text-brand-graphite hover:text-foreground")}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
