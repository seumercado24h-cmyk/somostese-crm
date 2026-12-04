import Link from "next/link";
import { ClipboardList, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ListFilters, Pager, buildHref, pageFrom, str } from "@/components/data/list-filters";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { BRIEFING_KEYS, BRIEFING_STATUS, BRIEFING_STATUS_VARIANT } from "@/lib/validation/operations";
import { formatDate } from "@/lib/formatting";
import { companyName, ilikeTerm, loadCompanyOptions } from "@/modules/commercial/queries";

export const metadata = { title: "Briefings" };
const PAGE = 30;

export default async function BriefingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("briefings.read");
  const sp = await searchParams;
  const q = str(sp.q);
  const status = str(sp.status);
  const company = str(sp.company);
  const page = pageFrom(sp.page);
  const supabase = await createClient();
  let query = supabase
    .from("briefings")
    .select("id, title, status, content, updated_at, company:companies(legal_name, trade_name), project:projects(id, name), owner:profiles!briefings_owner_id_fkey(full_name)", { count: "exact" })
    .order("updated_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (status) query = query.eq("status", status);
  if (company) query = query.eq("company_id", company);
  if (q) query = query.ilike("title", ilikeTerm(q));
  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  const companies = await loadCompanyOptions();
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Briefings" description="O combinado com o cliente antes de produzir, organizado pelo Método TESE: Território, Estratégia, Sistema e Evolução."
        actions={s.permissions.has("briefings.create") ? <Button asChild><Link href="/briefings/new"><Plus aria-hidden />Novo briefing</Link></Button> : undefined} />
      {sp.excluido && <Alert type="success">Briefing excluído.</Alert>}
      <ListFilters action="/briefings" q={q} placeholder="Buscar briefing" clearHref="/briefings"
        selects={[
          { name: "status", label: "Status", value: status, options: Object.entries(BRIEFING_STATUS).map(([value, label]) => ({ value, label })) },
          { name: "company", label: "Cliente", value: company, options: companies.map((c) => ({ value: c.id, label: c.name })) },
        ]} />
      <Card>
        <CardContent className="p-0 sm:p-2">
          {!data?.length ? <EmptyState icon={ClipboardList} title="Nenhum briefing" description="Registre objetivo, público, mensagem e entregáveis antes de começar a produção." /> : (
            <Table className="min-w-[700px]">
              <THead><TR><TH>Briefing</TH><TH>Responsável</TH><TH>Preenchido</TH><TH>Atualizado</TH><TH>Status</TH></TR></THead>
              <TBody>
                {data.map((b) => {
                  const filled = BRIEFING_KEYS.filter((k) => (b.content as Record<string, string>)?.[k]).length;
                  const project = b.project as unknown as { id: string; name: string } | null;
                  return (
                    <TR key={b.id}>
                      <TD><Link href={`/briefings/${b.id}`} className="font-semibold hover:text-primary hover:underline">{b.title}</Link>
                        <p className="text-xs text-muted-foreground">{companyName(b.company as unknown as { legal_name: string; trade_name: string | null })}{project ? ` · ${project.name}` : ""}</p></TD>
                      <TD>{(b.owner as unknown as { full_name: string } | null)?.full_name ?? "—"}</TD>
                      <TD className="tabular-nums">{filled}/{BRIEFING_KEYS.length}</TD>
                      <TD>{formatDate(b.updated_at)}</TD>
                      <TD><Badge variant={BRIEFING_STATUS_VARIANT[b.status as keyof typeof BRIEFING_STATUS_VARIANT]}>{BRIEFING_STATUS[b.status as keyof typeof BRIEFING_STATUS]}</Badge></TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Pager page={page} pageSize={PAGE} total={count ?? 0} hrefFor={(n) => buildHref("/briefings", { q, status, company, page: n })} />
    </div>
  );
}
