import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { InteractionForm } from "@/components/commercial/interaction-form";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { INTERACTION_TYPES, LEAD_STATUS } from "@/lib/validation/commercial";
import { whatsappLink } from "@/lib/validation/br";
import { formatDate, formatDateTime } from "@/lib/formatting";
import { deleteLead } from "@/modules/commercial/leads";
import { loadMembers, loadServiceOptions } from "@/modules/commercial/queries";
import { LeadForm } from "../lead-form";
import { ConvertLeadForm } from "./convert-form";

export const metadata = { title: "Lead" };

export default async function LeadPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("leads.read");
  const { id } = await params;
  const sp = await searchParams;
  const can = (p: string) => s.permissions.has(p);
  const supabase = await createClient();
  const { data: lead } = await supabase.from("leads").select("*, company:companies!leads_converted_company_id_fkey(id, legal_name, trade_name)").eq("id", id).maybeSingle();
  if (!lead) notFound();
  const [members, services, interactions] = await Promise.all([
    loadMembers(),
    loadServiceOptions(),
    can("interactions.read") ? supabase.from("interactions").select("id, type, summary, occurred_at, author:profiles!interactions_profile_id_fkey(full_name)").eq("lead_id", id).order("occurred_at", { ascending: false }) : null,
  ]);
  const converted = lead.status === "convertido";
  const company = lead.company as unknown as { id: string; legal_name: string; trade_name: string | null } | null;
  const wa = whatsappLink(lead.whatsapp);

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      {sp.novo && <Alert type="success">Lead cadastrado. Registre cada contato no histórico abaixo.</Alert>}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm"><Link href="/leads" className="text-muted-foreground hover:underline">Leads</Link></p>
          <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold">{lead.name}<Badge variant={converted ? "success" : "neutral"}>{LEAD_STATUS[lead.status as keyof typeof LEAD_STATUS]}</Badge></h2>
          <p className="text-sm text-muted-foreground">{lead.company_name ? `${lead.company_name} · ` : ""}entrou em {formatDate(lead.entered_at)}{lead.source ? ` via ${lead.source}` : ""}</p>
        </div>
        <div className="flex gap-2">
          {wa && <Button variant="outline" size="sm" asChild><a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden />Abrir WhatsApp</a></Button>}
          {can("leads.delete") && (
            <form action={deleteLead}>
              <input type="hidden" name="id" value={lead.id} />
              <ConfirmSubmit ariaLabel="Excluir lead" title="Excluir este lead?" description="O lead e o histórico vinculado a ele serão removidos. Empresas e negociações já criadas na conversão são mantidas."><Trash2 className="size-4" /></ConfirmSubmit>
            </form>
          )}
        </div>
      </div>

      {converted ? (
        <Alert type="success" title="Lead convertido">
          {company ? <>Virou a empresa <Link className="font-semibold underline" href={`/companies/${company.id}`}>{company.trade_name || company.legal_name}</Link> em {formatDate(lead.converted_at!)}.</> : "Convertido."}
        </Alert>
      ) : can("leads.update") && can("companies.create") && (
        <Card>
          <CardHeader><CardTitle>Converter lead</CardTitle><CardDescription>Quando o lead estiver qualificado e houver interesse real.</CardDescription></CardHeader>
          <CardContent><ConvertLeadForm leadId={lead.id} defaultTitle={`${(services.find((x) => x.id === lead.service_interest_id)?.name ?? "Proposta")} — ${lead.company_name || lead.name}`} canCreateOpportunity={can("opportunities.create")} /></CardContent>
        </Card>
      )}

      {interactions && (
        <Card>
          <CardHeader><CardTitle>Histórico de contato</CardTitle></CardHeader>
          <CardContent className="grid gap-6">
            {can("interactions.create") && <InteractionForm leadId={lead.id} companyId={company?.id} />}
            {!interactions.data?.length ? <p className="text-sm text-muted-foreground">Nenhum contato registrado.</p> : (
              <ol className="grid gap-3 border-l-2 border-border pl-4">
                {interactions.data.map((i) => (
                  <li key={i.id}>
                    <p className="text-xs text-muted-foreground"><span className="font-semibold text-foreground">{INTERACTION_TYPES[i.type as keyof typeof INTERACTION_TYPES]}</span> · {formatDateTime(i.occurred_at)} · {(i.author as unknown as { full_name: string } | null)?.full_name ?? "—"}</p>
                    <p className="whitespace-pre-line text-sm">{i.summary}</p>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Dados do lead</CardTitle></CardHeader>
        <CardContent>
          {converted || !can("leads.update") ? (
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-muted-foreground">WhatsApp</dt><dd>{lead.whatsapp ?? "—"}</dd></div>
              <div><dt className="text-muted-foreground">E-mail</dt><dd>{lead.email ?? "—"}</dd></div>
              <div className="sm:col-span-2"><dt className="text-muted-foreground">Observações</dt><dd className="whitespace-pre-line">{lead.notes ?? "—"}</dd></div>
            </dl>
          ) : (
            <LeadForm lead={lead} members={members} services={services.map((x) => ({ id: x.id, name: x.name }))} currentUserId={s.user.id} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
