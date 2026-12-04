import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeDollarSign, FileText, RotateCcw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { InteractionForm } from "@/components/commercial/interaction-form";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { INTERACTION_TYPES, PROPOSAL_STATUS } from "@/lib/validation/commercial";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/formatting";
import { reopenOpportunity } from "@/modules/commercial/opportunities";
import { companyName, loadCompanyOptions, loadContactOptions, loadMembers, loadStages } from "@/modules/commercial/queries";
import { OpportunityForm } from "../opportunity-form";
import { LoseForm } from "./lose-form";

export const metadata = { title: "Negociação" };
const statusLabel = { aberta: "Em aberto", ganha: "Ganha", perdida: "Perdida" } as const;

export default async function OpportunityPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requirePermission("opportunities.read");
  const { id } = await params;
  const can = (p: string) => s.permissions.has(p);
  const supabase = await createClient();
  const { data: o } = await supabase
    .from("opportunities")
    .select("*, company:companies(id, legal_name, trade_name), contact:contacts(full_name, whatsapp), owner:profiles!opportunities_owner_id_fkey(full_name), stage:pipeline_stages(name)")
    .eq("id", id)
    .maybeSingle();
  if (!o) notFound();
  const company = o.company as unknown as { id: string; legal_name: string; trade_name: string | null } | null;
  const [stages, members, companies, contacts, proposals, sales, interactions] = await Promise.all([
    loadStages(), loadMembers(), loadCompanyOptions(), loadContactOptions(),
    can("proposals.read") ? supabase.from("proposals").select("id, number, title, status, monthly_amount, one_time_amount, created_at").eq("opportunity_id", id).order("created_at", { ascending: false }) : null,
    can("sales.read") ? supabase.from("sales").select("id, sold_at, recurring_amount, one_time_amount, status").eq("opportunity_id", id) : null,
    can("interactions.read") ? supabase.from("interactions").select("id, type, summary, occurred_at, author:profiles!interactions_profile_id_fkey(full_name)").eq("opportunity_id", id).order("occurred_at", { ascending: false }) : null,
  ]);
  const open = o.status === "aberta";
  const qs = new URLSearchParams({ ...(company ? { company: company.id } : {}), opportunity: o.id }).toString();

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm"><Link href="/opportunities" className="text-muted-foreground hover:underline">Funil</Link></p>
          <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold">{o.title}
            <Badge variant={o.status === "ganha" ? "success" : o.status === "perdida" ? "outline" : "brand"}>{statusLabel[o.status as keyof typeof statusLabel]}</Badge>
          </h2>
          <p className="text-sm text-muted-foreground">
            {company ? <Link href={`/companies/${company.id}`} className="font-medium text-foreground hover:underline">{companyName(company)}</Link> : "Sem empresa"}
            {" · "}{(o.stage as unknown as { name: string } | null)?.name}
            {" · "}{(o.owner as unknown as { full_name: string } | null)?.full_name ?? "sem responsável"}
          </p>
        </div>
        {open && (
          <div className="flex flex-wrap gap-2">
            {can("proposals.create") && company && <Button variant="outline" size="sm" asChild><Link href={`/proposals/new?${qs}`}><FileText aria-hidden />Nova proposta</Link></Button>}
            {can("sales.create") && company && <Button size="sm" asChild><Link href={`/sales/new?${qs}`}><BadgeDollarSign aria-hidden />Registrar venda</Link></Button>}
          </div>
        )}
      </div>

      {o.status === "perdida" && (
        <Alert type="warning" title={`Perdida em ${o.closed_at ? formatDate(o.closed_at) : "—"}`}>
          <p className="whitespace-pre-line">{o.lost_reason}</p>
          {can("opportunities.update") && (
            <form action={reopenOpportunity} className="mt-2">
              <input type="hidden" name="id" value={o.id} />
              <Button type="submit" size="sm" variant="outline"><RotateCcw aria-hidden />Reabrir negociação</Button>
            </form>
          )}
        </Alert>
      )}
      {o.status === "ganha" && <Alert type="success" title={`Ganha em ${o.closed_at ? formatDate(o.closed_at) : "—"}`}>A venda foi registrada{sales?.data?.length ? <> em <Link href="/sales" className="font-semibold underline">Vendas</Link></> : ""}.</Alert>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardHeader><CardDescription>Fee mensal previsto</CardDescription><CardTitle className="text-2xl">{formatCurrency(Number(o.recurring_amount))}</CardTitle></CardHeader></Card>
        <Card><CardHeader><CardDescription>Projeto (valor único)</CardDescription><CardTitle className="text-2xl">{formatCurrency(Number(o.amount))}</CardTitle></CardHeader></Card>
        <Card><CardHeader><CardDescription>Previsão de fechamento</CardDescription><CardTitle className="text-2xl">{o.expected_close_date ? formatDate(o.expected_close_date) : "—"}</CardTitle></CardHeader></Card>
      </div>

      {proposals && (
        <Card>
          <CardHeader><CardTitle>Propostas</CardTitle></CardHeader>
          <CardContent>
            {!proposals.data?.length ? <p className="text-sm text-muted-foreground">Nenhuma proposta para esta negociação.</p> : (
              <ul className="divide-y divide-border">
                {proposals.data.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <Link href={`/proposals/${p.id}`} className="font-semibold hover:underline">#{p.number} · {p.title}</Link>
                    <span className="flex items-center gap-2">{formatCurrency(Number(p.monthly_amount))}/mês + {formatCurrency(Number(p.one_time_amount))}<Badge variant="outline">{PROPOSAL_STATUS[p.status as keyof typeof PROPOSAL_STATUS]}</Badge></span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {open && can("opportunities.update") && (
        <Card>
          <CardHeader><CardTitle>Dados da negociação</CardTitle></CardHeader>
          <CardContent className="grid gap-6">
            <OpportunityForm
              opportunity={{ id: o.id, title: o.title, company_id: o.company_id, contact_id: o.contact_id, stage_id: o.stage_id, owner_id: o.owner_id, amount: Number(o.amount), recurring_amount: Number(o.recurring_amount), expected_close_date: o.expected_close_date, notes: o.notes }}
              companies={companies} contacts={contacts} stages={stages.filter((x) => !x.is_won && !x.is_lost)} members={members} currentUserId={s.user.id} />
            <div className="border-t border-border pt-4"><LoseForm id={o.id} /></div>
          </CardContent>
        </Card>
      )}
      {!open && o.notes && <Card><CardHeader><CardTitle>Observações</CardTitle></CardHeader><CardContent><p className="whitespace-pre-line text-sm">{o.notes}</p></CardContent></Card>}

      {interactions && (
        <Card>
          <CardHeader><CardTitle>Histórico</CardTitle></CardHeader>
          <CardContent className="grid gap-6">
            {can("interactions.create") && <InteractionForm opportunityId={o.id} companyId={company?.id} />}
            {!interactions.data?.length ? <p className="text-sm text-muted-foreground">Nenhum registro ainda.</p> : (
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
    </div>
  );
}
