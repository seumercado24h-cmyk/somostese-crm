"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DropdownMenu } from "radix-ui";
import { Bell, ChevronDown, LogOut, Search, Settings, UserRound } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Avatar } from "@/components/ui/avatar";
import { findNavItem } from "@/config/navigation";
import { signOut } from "@/modules/auth/actions";
import { cn } from "@/lib/utils";

type Props = {
  user: { name: string; email: string; roleName: string; avatarUrl: string | null };
  unreadNotifications: number;
};

export function Header({ user, unreadNotifications }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();
  const current = findNavItem(pathname);
  const title = pathname.startsWith("/search") ? "Busca" : pathname.startsWith("/notifications") ? "Notificações" : current?.label ?? "SomosTese CRM";

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:h-20 lg:px-8">
        <Link href="/dashboard" className="lg:hidden" aria-label="Ir para o Dashboard">
          <BrandLogo variant="symbol" height={32} />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold sm:text-2xl lg:flex-none lg:text-[26px]">{title}</h1>

        <form
          role="search"
          className="mx-auto hidden w-full max-w-md md:block"
          onSubmit={(e) => {
            e.preventDefault();
            const term = q.trim();
            if (term.length >= 2) start(() => router.push(`/search?q=${encodeURIComponent(term)}`));
          }}
        >
          <label htmlFor="global-search" className="sr-only">Pesquisar no CRM</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              id="global-search"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar empresas, contatos, leads, CNPJ ou telefone"
              minLength={2}
              className={cn("h-11 w-full rounded-full border border-border bg-card pl-10 pr-4 text-sm placeholder:text-muted-foreground/70 focus-visible:outline-2 focus-visible:outline-ring", pending && "opacity-70")}
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link href="/search" className="rounded-full p-2.5 text-brand-graphite hover:bg-muted md:hidden" aria-label="Buscar">
            <Search className="size-5" aria-hidden />
          </Link>
          <Link href="/notifications" className="relative rounded-full p-2.5 text-brand-graphite hover:bg-muted" aria-label={`Notificações${unreadNotifications ? `: ${unreadNotifications} não lidas` : ""}`}>
            <Bell className="size-5" strokeWidth={1.8} aria-hidden />
            {unreadNotifications > 0 && (
              <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-4 text-primary-foreground">
                {unreadNotifications > 9 ? "9+" : unreadNotifications}
              </span>
            )}
          </Link>

          <DropdownMenu.Root>
            <DropdownMenu.Trigger className="flex items-center gap-2 rounded-full p-1 pr-2 hover:bg-muted" aria-label="Menu do usuário">
              <Avatar name={user.name} src={user.avatarUrl} size={36} />
              <span className="hidden text-left leading-tight sm:block">
                <span className="block max-w-40 truncate text-sm font-semibold">{user.name}</span>
                <span className="block text-xs text-muted-foreground">{user.roleName}</span>
              </span>
              <ChevronDown className="hidden size-4 text-muted-foreground sm:block" aria-hidden />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="end" sideOffset={8} className="z-50 min-w-56 rounded-[var(--radius-control)] border border-border bg-popover p-1.5 shadow-[var(--shadow-card)]">
                <div className="px-2.5 py-2">
                  <p className="truncate text-sm font-semibold">{user.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
                <DropdownMenu.Separator className="my-1 h-px bg-border" />
                <DropdownMenu.Item asChild>
                  <Link href="/settings/profile" className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-muted">
                    <UserRound className="size-4" aria-hidden /> Meu perfil
                  </Link>
                </DropdownMenu.Item>
                <DropdownMenu.Item asChild>
                  <Link href="/settings" className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-muted">
                    <Settings className="size-4" aria-hidden /> Configurações
                  </Link>
                </DropdownMenu.Item>
                <DropdownMenu.Separator className="my-1 h-px bg-border" />
                <DropdownMenu.Item
                  onSelect={() => start(() => signOut())}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-muted"
                >
                  <LogOut className="size-4" aria-hidden /> Sair
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>
    </header>
  );
}
