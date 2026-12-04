"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Dialog } from "radix-ui";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { allNavItems, mobilePrimary } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { NavList, isActive } from "./sidebar";

/** Barra inferior + menu lateral completo no celular (7.7). */
export function MobileNav({ permissions }: { permissions: string[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const set = new Set(permissions);
  const primary = mobilePrimary
    .map((href) => allNavItems.find((i) => i.href === href)!)
    .filter((i) => i && set.has(i.permission));

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <nav aria-label="Navegação rápida" className="fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="grid grid-cols-5">
          {primary.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? "page" : undefined}
                  className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium", active ? "text-sidebar-active" : "text-sidebar-muted")}>
                  <Icon className="size-5" strokeWidth={1.6} aria-hidden />
                  <span className="max-w-full truncate px-1">{item.label === "Funil comercial" ? "Funil" : item.label}</span>
                </Link>
              </li>
            );
          })}
          <li className={cn(primary.length < 4 && "col-start-5")}>
            <Dialog.Trigger className="flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium text-sidebar-muted">
              <Menu className="size-5" strokeWidth={1.6} aria-hidden />
              <span>Menu</span>
            </Dialog.Trigger>
          </li>
        </ul>
      </nav>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-brand-black/50 lg:hidden" />
        <Dialog.Content className="fixed inset-y-0 left-0 z-50 flex w-[86%] max-w-[320px] flex-col bg-sidebar text-sidebar-foreground lg:hidden">
          <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-5">
            <BrandLogo variant="horizontal" tone="negative" height={34} />
            <Dialog.Close aria-label="Fechar menu" className="rounded-md p-2 text-sidebar-muted hover:text-sidebar-foreground">
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>
          <Dialog.Title className="sr-only">Menu principal</Dialog.Title>
          <Dialog.Description className="sr-only">Todos os módulos do CRM</Dialog.Description>
          <NavList permissions={permissions} onNavigate={() => setOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
