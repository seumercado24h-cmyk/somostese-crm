import Link from "next/link";
import { FileSignature, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ListFilters, Pager, buildHref, pageFrom, str } from "@/components/data/list-filters";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { CONTRACT_STATUS } from "@/lib/validation/commercial";
import { addDaysIso, formatCurrency, formatDate, todayIso } from "@/lib/formatting";
import { companyName, ilikeTerm } from "@/modules/commercial/queries";

export const metadata = { title: "Contratos" };
const PAGE = 30;

export default async function ContractsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("contracts.read");
  const sp = await searchParams;
  const q = str(sp.q);
  const status = str(sp.status);
  const page = pageFrom(sp.page);
  const supabase = await createClient();
  let query = supabase
    .from("contracts")
    .select("id, number, title, status, start_date, end_date, renewal_date, monthly_value, company:companies(id, legal_name, trade_name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (status) query = query.eq("status", status);
  if (q) query = query.or(`title.ilike.${ilikeTerm(q)},number.ilike.${ilikeTerm(q)}`);
  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  const today = todayIso();
  const soon = addDaysIso(45);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Contratos" description="Contratos de fee mensal gerados pelas vendas e contratos cadastrados manualmente."
        actions={s.permissions.has("contracts.create") ? <Button variant="outline" asChild><Link href="/contracts/new"><Plus aria-hidden />Novo contrato</Link></Button> : undefined} />
      <ListFilters action="/contracts" q={q} placeholder="Buscar por objeto ou número" clearHref="/contracts"
        selects={[{ name: "status", label: "Status", value: status, options: Object.entries(CONTRACT_STATUS).map(([value, label]) => ({ value, label })) }]} />
      <Card>
        <CardContent className="p-0 sm:p-2">
          {!data?.length ? <EmptyState icon={FileSignature} title="Nenhum contrato" description="Ao registrar uma venda com fee mensal, o contrato aparece aqui automaticamente." /> : (
            <Table className="min-w-[760px]">
              <THead><TR><TH>Contrato</TH><TH className="text-right">Mensal</TH><TH>Vigência</TH><TH>Renovação</TH><TH>Status</TH></TR></THead>
              <TBody>
                {data.map((k) => {
                  const renewSoon = k.status === "ativo" && k.renewal_date && k.renewal_date >= today && k.renewal_date <= soon;
                  return (
                    <TR key={k.id}>
                      <TD><Link href={`/contracts/${k.id}`} className="font-semibold hover:text-primary hover:underline">{k.number ? `${k.number} · ` : ""}{k.title}</Link><p className="text-xs text-muted-foreground">{companyName(k.company as unknown as { legal_name: string; trade_name: string | null } | null)}</p></TD>
                      <TD className="text-right tabular-nums">{formatCurrency(Number(k.monthly_value))}</TD>
                      <TD className="whitespace-nowrap">{k.start_date ? formatDate(k.start_date) : "—"}{k.end_date ? ` a ${formatDate(k.end_date)}` : ""}</TD>
                      <TD>{k.renewal_date ? <span className="flex items-center gap-1">{formatDate(k.renewal_date)}{renewSoon && <Badge variant="warning">em breve</Badge>}</span> : "—"}</TD>
                      <TD><Badge variant={k.status === "ativo" ? "success" : k.status === "suspenso" ? "warning" : "outline"}>{CONTRACT_STATUS[k.status as keyof typeof CONTRACT_STATUS]}</Badge></TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Pager page={page} pageSize={PAGE} total={count ?? 0} hrefFor={(n) => buildHref("/contracts", { q, status, page: n })} />
    </div>
  );
}
