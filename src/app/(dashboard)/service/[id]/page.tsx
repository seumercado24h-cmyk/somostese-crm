import Link from "next/link";
import { notFound } from "next/navigation";
import { LifeBuoy } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { CHANNELS, CONVERSATION_STATUS, CONVERSATION_STATUS_VARIANT } from "@/lib/validation/operations";
import { companyName, loadMembers } from "@/modules/commercial/queries";
import { fmtLocal } from "@/modules/operations/queries";
import { assignConversation, reopenConversation } from "@/modules/operations/service";
import { cn } from "@/lib/utils";
import { CloseForm, MessageForm } from "./message-forms";

export const metadata = { title: "Atendimento" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requirePermission("service.read");
  const { id } = await params;
  const supabase = await createClient();
  const { data: c } = await supabase.from("conversations")
    .select("*, company:companies(id, legal_name, trade_name), contact:contacts(full_name, whatsapp, phone, email), assignee:profiles!conversations_assignee_id_fkey(full_name)")
    .eq("id", id).maybeSingle();
  if (!c) notFound();
  const { data: msgs } = await supabase.from("messages").select("id, direction, body, sent_at, sender:profiles!messages_sender_profile_id_fkey(full_name)").eq("conversation_id", id).order("sent_at");
  const canEdit = s.permissions.has("service.update");
  const canAssign = canEdit && s.permissions.has("service.read_all");
  const members = canAssign ? await loadMembers() : [];
  const company = c.company as unknown as { id: string; legal_name: string; trade_name: string | null } | null;
  const contact = c.contact as unknown as { full_name: string; whatsapp: string | null; phone: string | null; email: string | null } | null;
  const closed = c.status === "encerrada";
  const waText = contact?.whatsapp ?? contact?.phone;
  const wa = waText ? `https://wa.me/55${waText.replace(/\D/g, "").replace(/^55/, "")}` : null;
  const responseMin = c.first_response_at ? Math.round((Date.parse(c.first_response_at) - Date.parse(c.created_at)) / 60000) : null;

  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      <div>
        <p className="text-sm"><Link href="/service" className="text-muted-foreground hover:underline">Atendimento</Link> <span className="font-mono text-xs text-muted-foreground">· {c.protocol}</span></p>
        <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold">{c.subject ?? "Atendimento"}
          <Badge variant={CONVERSATION_STATUS_VARIANT[c.status as keyof typeof CONVERSATION_STATUS_VARIANT]}>{CONVERSATION_STATUS[c.status as keyof typeof CONVERSATION_STATUS]}</Badge></h2>
        <p className="text-sm text-muted-foreground">
          {CHANNELS[c.channel as keyof typeof CHANNELS]}
          {contact && <> · {contact.full_name}</>}
          {company && <> · <Link className="font-medium text-foreground hover:underline" href={`/companies/${company.id}`}>{companyName(company)}</Link></>}
          {" · "}aberto {fmtLocal(c.created_at)}
          {responseMin != null ? <> · primeira resposta em {responseMin < 60 ? `${responseMin} min` : `${Math.round(responseMin / 60)} h`}</> : c.sla_due_at && !closed ? <> · responder até {fmtLocal(c.sla_due_at)}</> : null}
          {c.satisfaction && <> · satisfação {"★".repeat(c.satisfaction)}</>}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {wa && <Button size="sm" variant="outline" asChild><a href={wa} target="_blank" rel="noopener noreferrer">Abrir no WhatsApp</a></Button>}
          {s.permissions.has("tickets.create") && <Button size="sm" variant="outline" asChild><Link href={`/tickets/new${company ? `?company=${company.id}` : ""}`}><LifeBuoy aria-hidden />Abrir ticket</Link></Button>}
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>Conversa</CardTitle><CardDescription>Registre o que o cliente escreveu e o que a equipe respondeu. A vez de responder é atualizada sozinha.</CardDescription></CardHeader>
        <CardContent className="grid gap-4">
          {!msgs?.length ? <p className="text-sm text-muted-foreground">Nenhuma mensagem registrada.</p> : (
            <ol className="grid gap-2">
              {msgs.map((m) => (
                <li key={m.id} className={cn("max-w-[85%] rounded-[var(--radius-control)] px-3 py-2 text-sm",
                  m.direction === "entrada" ? "justify-self-start bg-muted" : m.direction === "saida" ? "justify-self-end bg-brand-black text-brand-cream" : "justify-self-center border border-dashed border-border italic")}>
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <p className={cn("mt-1 text-[11px]", m.direction === "saida" ? "text-brand-cream/80" : "text-muted-foreground")}>
                    {m.direction === "entrada" ? contact?.full_name ?? "Cliente" : (m.sender as unknown as { full_name: string } | null)?.full_name ?? "Equipe"}{m.direction === "interna" ? " (nota interna)" : ""} · {fmtLocal(m.sent_at)}
                  </p>
                </li>
              ))}
            </ol>
          )}
          {canEdit && !closed && <MessageForm conversationId={c.id} />}
        </CardContent>
      </Card>

      {canEdit && (
        <Card>
          <CardHeader><CardTitle>{closed ? "Atendimento encerrado" : "Encerrar ou transferir"}</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            {closed ? (
              <form action={reopenConversation}><input type="hidden" name="id" value={c.id} /><Button type="submit" variant="outline">Reabrir atendimento</Button></form>
            ) : <CloseForm id={c.id} />}
            {canAssign && (
              <form action={assignConversation} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={c.id} />
                <div><label htmlFor="assign" className="text-sm font-medium">Responsável</label>
                  <NativeSelect id="assign" name="assigneeId" defaultValue={c.assignee_id ?? ""} className="mt-1 w-56">
                    <option value="">Sem responsável</option>
                    {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </NativeSelect></div>
                <Button type="submit" variant="ghost">Transferir</Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
