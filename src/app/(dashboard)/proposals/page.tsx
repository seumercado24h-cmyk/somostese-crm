import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ListFilters, Pager, buildHref, pageFrom, str } from "@/components/data/list-filters";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { PROPOSAL_STATUS, PROPOSAL_STATUS_VARIANT } from "@/lib/validation/commercial";
import { formatCurrency, formatDate } from "@/lib/formatting";
import { companyName, ilikeTerm } from "@/modules/commercial/queries";

export const metadata = { title: "Propostas" };
const PAGE = 30;

export default async function ProposalsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("proposals.read");
  const sp = await searchParams;
  const q = str(sp.q);
  const status = str(sp.status);
  const page = pageFrom(sp.page);
  const supabase = await createClient();
  let query = supabase
    .from("proposals")
    .select("id, number, title, status, monthly_amount, one_time_amount, valid_until, sent_at, created_at, company:companies(legal_name, trade_name), owner:profiles!proposals_owner_id_fkey(full_name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (status) query = query.eq("status", status);
  if (q) query = /^\d+$/.test(q) ? query.eq("number", Number(q)) : query.ilike("title", ilikeTerm(q));
  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  const href = (p: Record<string, string | number | undefined>) => buildHref("/proposals", { q, status, ...p });

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Propostas" description="Orçamentos enviados aos clientes, com fee mensal e projetos separados."
        actions={s.permissions.has("proposals.create") ? <Button asChild><Link href="/proposals/new"><Plus aria-hidden />Nova proposta</Link></Button> : undefined} />
      <ListFilters action="/proposals" q={q} placeholder="Buscar por título ou número" clearHref="/proposals"
        selects={[{ name: "status", label: "Status", value: status, options: Object.entries(PROPOSAL_STATUS).map(([value, label]) => ({ value, label })) }]} />
      <Card>
        <CardContent className="p-0 sm:p-2">
          {!data?.length ? <EmptyState icon={FileText} title="Nenhuma proposta" description="Crie propostas a partir da ficha da empresa ou da negociação." /> : (
            <Table className="min-w-[760px]">
              <THead><TR><TH>Proposta</TH><TH>Responsável</TH><TH className="text-right">Fee mensal</TH><TH className="text-right">Projeto</TH><TH>Validade</TH><TH>Status</TH></TR></THead>
              <TBody>
                {data.map((p) => (
                  <TR key={p.id}>
                    <TD><Link href={`/proposals/${p.id}`} className="font-semibold hover:text-primary hover:underline">#{p.number} · {p.title}</Link><p className="text-xs text-muted-foreground">{companyName(p.company as unknown as { legal_name: string; trade_name: string | null } | null)} · criada {formatDate(p.created_at)}</p></TD>
                    <TD>{(p.owner as unknown as { full_name: string } | null)?.full_name ?? "—"}</TD>
                    <TD className="text-right">{formatCurrency(Number(p.monthly_amount))}</TD>
                    <TD className="text-right">{formatCurrency(Number(p.one_time_amount))}</TD>
                    <TD>{p.valid_until ? formatDate(p.valid_until) : "—"}</TD>
                    <TD><Badge variant={PROPOSAL_STATUS_VARIANT[p.status as keyof typeof PROPOSAL_STATUS_VARIANT]}>{PROPOSAL_STATUS[p.status as keyof typeof PROPOSAL_STATUS]}</Badge></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Pager page={page} pageSize={PAGE} total={count ?? 0} hrefFor={(n) => href({ page: n })} />
    </div>
  );
}
