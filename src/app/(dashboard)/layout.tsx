import { cookies } from "next/headers";
import { after } from "next/server";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Header } from "@/components/layout/header";
import { requireSession } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  // Reserva das automações: se o agendador do banco não rodou nos últimos 10 minutos, roda depois de responder.
  after(async () => { await supabase.rpc("run_automations", {}); });
  const permissions = s.permissions.toArray();
  const collapsed = (await cookies()).get("tese_sidebar_collapsed")?.value === "1";

  return (
    <div className="flex min-h-dvh">
      <Sidebar permissions={permissions} initialCollapsed={collapsed} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          user={{ name: s.profile.full_name, email: s.profile.email, roleName: s.profile.role.name, avatarUrl: s.profile.avatar_url }}
          unreadNotifications={count ?? 0}
        />
        <main id="conteudo" className="flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-10">{children}</main>
      </div>
      <MobileNav permissions={permissions} />
    </div>
  );
}
