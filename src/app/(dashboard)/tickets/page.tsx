import Link from "next/link";
import { LifeBuoy, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ListFilters, Pager, buildHref, pageFrom, str } from "@/components/data/list-filters";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { TICKET_CATEGORIES, TICKET_PRIORITY, TICKET_PRIORITY_VARIANT, TICKET_STATUS, TICKET_STATUS_VARIANT } from "@/lib/validation/operations";
import { companyName, ilikeTerm, loadMembers } from "@/modules/commercial/queries";
import { fmtLocal, slaState } from "@/modules/operations/queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Tickets" };
const PAGE = 30;
const OPEN = ["aberto", "em_atendimento", "aguardando_cliente", "aguardando_terceiro"];

export default async function TicketsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("tickets.read");
  const sp = await searchParams;
  const q = str(sp.q);
  const status = str(sp.status);
  const priority = str(sp.priority);
  const category = str(sp.category);
  const assignee = str(sp.assignee);
  const late = str(sp.late);
  const page = pageFrom(sp.page);
  const nowIso = new Date().toISOString();
  const supabase = await createClient();
  let query = supabase
    .from("tickets")
    .select("id, protocol, subject, category, priority, status, opened_at, due_at, company:companies(legal_name, trade_name), assignee:profiles!tickets_assignee_id_fkey(full_name)", { count: "exact" })
    .order("due_at", { ascending: true, nullsFirst: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  query = status ? query.eq("status", status) : query.in("status", OPEN);
  if (priority) query = query.eq("priority", priority);
  if (category) query = query.eq("category", category);
  if (assignee) query = query.eq("assignee_id", assignee);
  if (late) query = query.lt("due_at", nowIso).in("status", OPEN);
  if (q) query = query.or(`subject.ilike.${ilikeTerm(q)},protocol.ilike.${ilikeTerm(q)}`);
  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  const members = s.permissions.has("tickets.read_all") ? await loadMembers() : [];
  const { count: lateCount } = await supabase.from("tickets").select("id", { count: "exact", head: true }).in("status", OPEN).lt("due_at", nowIso);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Tickets" description="Solicitações dos clientes com protocolo, prioridade e prazo. Os mais urgentes ficam no topo."
        actions={s.permissions.has("tickets.create") ? <Button asChild><Link href="/tickets/new"><Plus aria-hidden />Abrir ticket</Link></Button> : undefined} />
      {(lateCount ?? 0) > 0 && !late && (
        <Link href="/tickets?late=1" className="mb-4 flex items-center gap-2 rounded-[var(--radius-control)] border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm font-medium hover:bg-destructive/10">
          <span className="rounded-full bg-destructive px-2 text-xs text-destructive-foreground">{lateCount}</span>ticket(s) com prazo vencido. Ver agora
        </Link>
      )}
      <ListFilters action="/tickets" q={q} placeholder="Buscar por assunto ou protocolo" clearHref="/tickets" hidden={{ late }}
        selects={[
          { name: "status", label: "Status", value: status, options: Object.entries(TICKET_STATUS).map(([value, label]) => ({ value, label })) },
          { name: "priority", label: "Prioridade", value: priority, options: Object.entries(TICKET_PRIORITY).map(([value, label]) => ({ value, label })) },
          { name: "category", label: "Categoria", value: category, options: Object.entries(TICKET_CATEGORIES).map(([value, label]) => ({ value, label })) },
          ...(members.length ? [{ name: "assignee", label: "Responsável", value: assignee, options: members.map((m) => ({ value: m.id, label: m.name })) }] : []),
        ]} />
      {!status && <p className="mb-3 text-xs text-muted-foreground">{late ? "Somente tickets com prazo vencido." : "Mostrando tickets em aberto. Use o filtro de status para ver resolvidos."}</p>}
      <Card>
        <CardContent className="p-0 sm:p-2">
          {!data?.length ? <EmptyState icon={LifeBuoy} title="Nenhum ticket" description={late ? "Nada vencido. 👏" : "Quando um cliente pedir algo, abra um ticket para acompanhar até resolver."} /> : (
            <Table className="min-w-[820px]">
              <THead><TR><TH>Protocolo</TH><TH>Assunto</TH><TH>Prioridade</TH><TH>Prazo</TH><TH>Responsável</TH><TH>Status</TH></TR></THead>
              <TBody>
                {data.map((t) => {
                  const sla = slaState(t.due_at, t.opened_at, !OPEN.includes(t.status), nowIso);
                  return (
                    <TR key={t.id}>
                      <TD className="whitespace-nowrap font-mono text-xs">{t.protocol}</TD>
                      <TD><Link href={`/tickets/${t.id}`} className="font-semibold hover:text-primary hover:underline">{t.subject}</Link>
                        <p className="text-xs text-muted-foreground">{TICKET_CATEGORIES[t.category as keyof typeof TICKET_CATEGORIES]}{t.company ? ` · ${companyName(t.company as unknown as { legal_name: string; trade_name: string | null })}` : ""}</p></TD>
                      <TD><Badge variant={TICKET_PRIORITY_VARIANT[t.priority as keyof typeof TICKET_PRIORITY_VARIANT]}>{TICKET_PRIORITY[t.priority as keyof typeof TICKET_PRIORITY]}</Badge></TD>
                      <TD className={cn("whitespace-nowrap text-sm", sla === "late" && "font-semibold text-destructive", sla === "warn" && "font-semibold")}>
                        {t.due_at ? fmtLocal(t.due_at) : "—"}{sla === "late" && <span className="block text-xs">vencido</span>}{sla === "warn" && <span className="block text-xs text-muted-foreground">vence em breve</span>}
                      </TD>
                      <TD>{(t.assignee as unknown as { full_name: string } | null)?.full_name ?? "—"}</TD>
                      <TD><Badge variant={TICKET_STATUS_VARIANT[t.status as keyof typeof TICKET_STATUS_VARIANT]}>{TICKET_STATUS[t.status as keyof typeof TICKET_STATUS]}</Badge></TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Pager page={page} pageSize={PAGE} total={count ?? 0} hrefFor={(n) => buildHref("/tickets", { q, status, priority, category, assignee, late, page: n })} />
    </div>
  );
}
