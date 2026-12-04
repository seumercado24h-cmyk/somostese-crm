import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { TICKET_CATEGORIES, TICKET_PRIORITY, TICKET_PRIORITY_VARIANT, TICKET_STATUS, TICKET_STATUS_VARIANT } from "@/lib/validation/operations";
import { companyName, loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";
import { fmtLocal, loadContactsWithCompany, slaState, toLocalInput } from "@/modules/operations/queries";
import { TicketForm } from "../ticket-form";
import { NoteForm } from "./note-form";

export const metadata = { title: "Ticket" };
const OPEN = ["aberto", "em_atendimento", "aguardando_cliente", "aguardando_terceiro"];

export default async function TicketPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("tickets.read");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: t } = await supabase.from("tickets")
    .select("*, company:companies(id, legal_name, trade_name), contact:contacts(full_name, phone, email), assignee:profiles!tickets_assignee_id_fkey(full_name)")
    .eq("id", id).maybeSingle();
  if (!t) notFound();
  const canEdit = s.permissions.has("tickets.update");
  const [{ data: notes }, companies, contacts, members] = await Promise.all([
    supabase.from("ticket_notes").select("id, kind, body, created_at, author:profiles!ticket_notes_created_by_fkey(full_name)").eq("ticket_id", id).order("created_at", { ascending: false }),
    canEdit ? loadCompanyOptions() : Promise.resolve([]),
    canEdit ? loadContactsWithCompany() : Promise.resolve([]),
    canEdit ? loadMembers() : Promise.resolve([]),
  ]);
  const company = t.company as unknown as { id: string; legal_name: string; trade_name: string | null } | null;
  const contact = t.contact as unknown as { full_name: string; phone: string | null; email: string | null } | null;
  const assignee = t.assignee as unknown as { full_name: string } | null;
  const sla = slaState(t.due_at, t.opened_at, !OPEN.includes(t.status), new Date().toISOString());

  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      {sp.novo && <Alert type="success">Ticket aberto com o protocolo {t.protocol}.</Alert>}
      {sla === "late" && <Alert type="error">Prazo vencido em {fmtLocal(t.due_at!)}.</Alert>}
      <div>
        <p className="text-sm"><Link href="/tickets" className="text-muted-foreground hover:underline">Tickets</Link> <span className="font-mono text-xs text-muted-foreground">· {t.protocol}</span></p>
        <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold">{t.subject}
          <Badge variant={TICKET_STATUS_VARIANT[t.status as keyof typeof TICKET_STATUS_VARIANT]}>{TICKET_STATUS[t.status as keyof typeof TICKET_STATUS]}</Badge>
          <Badge variant={TICKET_PRIORITY_VARIANT[t.priority as keyof typeof TICKET_PRIORITY_VARIANT]}>{TICKET_PRIORITY[t.priority as keyof typeof TICKET_PRIORITY]}</Badge></h2>
        <p className="text-sm text-muted-foreground">
          {TICKET_CATEGORIES[t.category as keyof typeof TICKET_CATEGORIES]}
          {company && <> · <Link className="font-medium text-foreground hover:underline" href={`/companies/${company.id}`}>{companyName(company)}</Link></>}
          {contact && <> · {contact.full_name}{contact.phone ? ` (${contact.phone})` : ""}</>}
          {" · "}aberto {fmtLocal(t.opened_at)}
          {t.due_at && <> · prazo {fmtLocal(t.due_at)}</>}
          {assignee && <> · {assignee.full_name}</>}
          {t.resolved_at && <> · resolvido {fmtLocal(t.resolved_at)}</>}
        </p>
      </div>
      {t.solution && !canEdit && <Card><CardHeader><CardTitle>Solução</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm">{t.solution}</p></CardContent></Card>}

      <Card>
        <CardHeader><CardTitle>Histórico</CardTitle><CardDescription>Comentários da equipe e mudanças de status ficam registrados aqui.</CardDescription></CardHeader>
        <CardContent className="grid gap-4">
          {canEdit && <NoteForm ticketId={t.id} />}
          {!notes?.length ? <p className="text-sm text-muted-foreground">Sem registros ainda.</p> : (
            <ol className="grid gap-3 border-l-2 border-border pl-4">
              {notes.map((n) => (
                <li key={n.id} className="text-sm">
                  <p className="text-xs text-muted-foreground">{fmtLocal(n.created_at)}{(n.author as unknown as { full_name: string } | null) ? ` · ${(n.author as unknown as { full_name: string }).full_name}` : ""}</p>
                  <p className={n.kind === "status" ? "italic text-muted-foreground" : "whitespace-pre-wrap"}>{n.body}</p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      {canEdit && (
        <Card>
          <CardHeader><CardTitle>Atualizar ticket</CardTitle><CardDescription>Para resolver, mude o status para Resolvido e descreva a solução.</CardDescription></CardHeader>
          <CardContent>
            <TicketForm companies={companies} contacts={contacts} members={members} canAssign={s.permissions.has("tickets.read_all")}
              ticket={{ id: t.id, subject: t.subject, category: t.category, priority: t.priority, status: t.status, company_id: t.company_id, contact_id: t.contact_id, assignee_id: t.assignee_id, due_local: toLocalInput(t.due_at), description: t.description, solution: t.solution }} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
