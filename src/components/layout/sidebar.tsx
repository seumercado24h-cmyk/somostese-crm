"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { navigation } from "@/config/navigation";
import { cn } from "@/lib/utils";

export function useVisibleNavigation(permissions: string[]) {
  const set = new Set(permissions);
  return navigation
    .map((g) => ({ ...g, items: g.items.filter((i) => set.has(i.permission)) }))
    .filter((g) => g.items.length > 0);
}

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

export function NavList({ permissions, collapsed = false, onNavigate }: { permissions: string[]; collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const groups = useVisibleNavigation(permissions);
  return (
    <nav aria-label="Menu principal" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {groups.map((g) => (
        <div key={g.label}>
          {!collapsed && <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-sidebar-muted">{g.label}</p>}
          <ul className="space-y-0.5">
            {g.items.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium transition-colors",
                      active ? "bg-sidebar-hover text-sidebar-active" : "text-sidebar-foreground/85 hover:bg-sidebar-hover hover:text-sidebar-foreground",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    {active && <span aria-hidden className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-sidebar-active" />}
                    <Icon className="size-[18px] shrink-0" strokeWidth={1.6} aria-hidden />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {collapsed && <span className="sr-only">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export const SIDEBAR_COOKIE = "tese_sidebar_collapsed";

export function Sidebar({ permissions, initialCollapsed = false }: { permissions: string[]; initialCollapsed?: boolean }) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    // Preferência de interface (não sensível), lida pelo servidor para evitar "piscar" o menu.
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  };

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-[width] duration-200 lg:flex",
        collapsed ? "w-[76px]" : "w-[260px]",
      )}
    >
      <div className={cn("flex h-20 items-center border-b border-sidebar-border", collapsed ? "justify-center px-2" : "px-6")}>
        <Link href="/dashboard" aria-label="Ir para o Dashboard">
          {collapsed ? <BrandLogo variant="symbol" tone="negative" height={36} priority /> : <BrandLogo variant="horizontal" tone="negative" height={44} priority />}
        </Link>
      </div>
      <NavList permissions={permissions} collapsed={collapsed} />
      <div className="border-t border-sidebar-border p-3">
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
          className={cn("flex w-full items-center gap-3 rounded-[var(--radius-control)] px-3 py-2 text-sm text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground", collapsed && "justify-center px-0")}
        >
          {collapsed ? <ChevronsRight className="size-[18px]" aria-hidden /> : <><ChevronsLeft className="size-[18px]" aria-hidden /><span>Recolher menu</span></>}
        </button>
      </div>
    </aside>
  );
}
