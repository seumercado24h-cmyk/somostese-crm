import Link from "next/link";
import { Bell } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SubmitButton } from "@/components/forms/submit-button";
import { requireSession } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { markNotificationsRead } from "@/modules/settings/actions";
import { cn } from "@/lib/utils";

export const metadata = { title: "Notificações" };

export default async function NotificationsPage() {
  await requireSession();
  const supabase = await createClient();
  const { data, error } = await supabase.from("notifications").select("id, title, body, link, read_at, created_at").order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  const unread = (data ?? []).filter((n) => !n.read_at).length;
  return (
    <Card className="mx-auto max-w-3xl">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{unread ? `${unread} não lida(s)` : "Notificações"}</CardTitle>
        {unread > 0 && <form action={markNotificationsRead}><SubmitButton size="sm" variant="outline">Marcar todas como lidas</SubmitButton></form>}
      </CardHeader>
      <CardContent>
        {!data?.length ? <EmptyState icon={Bell} title="Nenhuma notificação" description="Alertas de tarefas, tickets e automações aparecerão aqui." /> : (
          <ul className="divide-y divide-border">
            {data.map((n) => (
              <li key={n.id} className={cn("flex items-start gap-3 py-3", !n.read_at && "font-medium")}>
                <span aria-hidden className={cn("mt-2 size-2 rounded-full", n.read_at ? "bg-transparent" : "bg-primary")} />
                <div className="min-w-0 flex-1">
                  {n.link ? <Link href={n.link} className="hover:underline">{n.title}</Link> : <p>{n.title}</p>}
                  {n.body && <p className="text-sm font-normal text-muted-foreground">{n.body}</p>}
                  <p className="text-xs font-normal text-brand-graphite">{new Date(n.created_at).toLocaleString("pt-BR")}</p>
                </div>
                {!n.read_at && <form action={markNotificationsRead}><input type="hidden" name="id" value={n.id} /><SubmitButton size="sm" variant="ghost">Marcar como lida</SubmitButton></form>}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
