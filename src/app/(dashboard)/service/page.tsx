import Link from "next/link";
import { Headset, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ListFilters, Pager, buildHref, pageFrom, str } from "@/components/data/list-filters";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { CHANNELS, CONVERSATION_STATUS, CONVERSATION_STATUS_VARIANT } from "@/lib/validation/operations";
import { companyName, ilikeTerm } from "@/modules/commercial/queries";
import { fmtLocal } from "@/modules/operations/queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Atendimento" };
const PAGE = 30;

export default async function ServicePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("service.read");
  const sp = await searchParams;
  const q = str(sp.q);
  const status = str(sp.status);
  const channel = str(sp.channel);
  const page = pageFrom(sp.page);
  const nowIso = new Date().toISOString();
  const supabase = await createClient();
  let query = supabase
    .from("conversations")
    .select("id, protocol, channel, subject, status, priority, sla_due_at, first_response_at, updated_at, company:companies(legal_name, trade_name), contact:contacts(full_name), assignee:profiles!conversations_assignee_id_fkey(full_name)", { count: "exact" })
    .order("updated_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  query = status ? query.eq("status", status) : query.neq("status", "encerrada");
  if (channel) query = query.eq("channel", channel);
  if (q) query = query.or(`subject.ilike.${ilikeTerm(q)},protocol.ilike.${ilikeTerm(q)}`);
  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  const { count: waiting } = await supabase.from("conversations").select("id", { count: "exact", head: true }).eq("status", "aguardando_equipe");

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Atendimento" description="Todas as conversas com clientes num lugar só, com protocolo e prazo para a primeira resposta. Registre o que chega por WhatsApp, Instagram, telefone ou e-mail."
        actions={s.permissions.has("service.create") ? <Button asChild><Link href="/service/new"><Plus aria-hidden />Novo atendimento</Link></Button> : undefined} />
      {(waiting ?? 0) > 0 && status !== "aguardando_equipe" && (
        <Link href="/service?status=aguardando_equipe" className="mb-4 flex items-center gap-2 rounded-[var(--radius-control)] border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm font-medium hover:bg-destructive/10">
          <span className="rounded-full bg-destructive px-2 text-xs text-destructive-foreground">{waiting}</span>conversa(s) esperando resposta da equipe
        </Link>
      )}
      <ListFilters action="/service" q={q} placeholder="Buscar por assunto ou protocolo" clearHref="/service"
        selects={[
          { name: "status", label: "Status", value: status, options: Object.entries(CONVERSATION_STATUS).map(([value, label]) => ({ value, label })) },
          { name: "channel", label: "Canal", value: channel, options: Object.entries(CHANNELS).map(([value, label]) => ({ value, label })) },
        ]} />
      {!data?.length ? <Card><CardContent><EmptyState icon={Headset} title="Nenhum atendimento" description="Abra um atendimento quando um cliente entrar em contato." /></CardContent></Card> : (
        <ul className="grid gap-2">
          {data.map((c) => {
            const lateReply = !c.first_response_at && c.status !== "encerrada" && c.sla_due_at && c.sla_due_at < nowIso;
            const who = (c.contact as unknown as { full_name: string } | null)?.full_name;
            const co = c.company ? companyName(c.company as unknown as { legal_name: string; trade_name: string | null }) : null;
            return (
              <li key={c.id}>
                <Link href={`/service/${c.id}`} className={cn("flex flex-col gap-1 rounded-[var(--radius-card)] border bg-card p-4 transition-shadow hover:shadow-md sm:flex-row sm:items-center sm:justify-between", lateReply ? "border-destructive/60" : "border-border")}>
                  <div className="min-w-0">
                    <p className="font-semibold">{c.subject}</p>
                    <p className="text-sm text-muted-foreground">{[who, co].filter(Boolean).join(" · ")} · {CHANNELS[c.channel as keyof typeof CHANNELS]} · <span className="font-mono text-xs">{c.protocol}</span></p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
                    {lateReply && <Badge variant="destructive">Sem resposta no prazo</Badge>}
                    <Badge variant={CONVERSATION_STATUS_VARIANT[c.status as keyof typeof CONVERSATION_STATUS_VARIANT]}>{CONVERSATION_STATUS[c.status as keyof typeof CONVERSATION_STATUS]}</Badge>
                    <span className="text-muted-foreground">{fmtLocal(c.updated_at)}</span>
                    {(c.assignee as unknown as { full_name: string } | null) && <span className="text-muted-foreground">· {(c.assignee as unknown as { full_name: string }).full_name}</span>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Pager page={page} pageSize={PAGE} total={count ?? 0} hrefFor={(n) => buildHref("/service", { q, status, channel, page: n })} />
    </div>
  );
}
