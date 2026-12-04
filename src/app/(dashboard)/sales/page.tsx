import Link from "next/link";
import { Plus, ShoppingBag } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, NativeSelect } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { str } from "@/components/data/list-filters";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate, todayIso } from "@/lib/formatting";
import { companyName, ilikeTerm, loadMembers } from "@/modules/commercial/queries";
import { CancelSale } from "./cancel-sale";

export const metadata = { title: "Vendas" };

function monthRange(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const end = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${ym}-01`, to: `${ym}-${String(end).padStart(2, "0")}` };
}

export default async function SalesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("sales.read");
  const sp = await searchParams;
  const q = str(sp.q);
  const seller = str(sp.seller);
  const month = /^\d{4}-\d{2}$/.test(str(sp.mes) ?? "") ? str(sp.mes)! : q ? "" : todayIso().slice(0, 7);
  const supabase = await createClient();

  let query = supabase
    .from("sales")
    .select("id, sold_at, amount, one_time_amount, recurring_amount, status, notes, company:companies(id, legal_name, trade_name), seller:profiles!sales_seller_id_fkey(full_name)")
    .order("sold_at", { ascending: false })
    .limit(500);
  if (month) { const r = monthRange(month); query = query.gte("sold_at", r.from).lte("sold_at", r.to); }
  if (seller) query = query.eq("seller_id", seller);
  if (q) {
    const { data: cs } = await supabase.from("companies").select("id").or(`legal_name.ilike.${ilikeTerm(q)},trade_name.ilike.${ilikeTerm(q)}`).limit(200);
    query = query.in("company_id", (cs ?? []).map((c) => c.id));
  }
  const [{ data, error }, members] = await Promise.all([query, loadMembers()]);
  if (error) throw new Error(error.message);
  const ok = (data ?? []).filter((x) => x.status === "confirmada");
  const sumMrr = ok.reduce((a, x) => a + Number(x.recurring_amount), 0);
  const sumOne = ok.reduce((a, x) => a + Number(x.one_time_amount), 0);
  const canCancel = s.permissions.has("sales.update");
  const label = month ? new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`)) : "todo o período";

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Vendas" description="Fechamentos registrados. Fee mensal e projetos separados."
        actions={s.permissions.has("sales.create") ? <Button asChild><Link href="/sales/new"><Plus aria-hidden />Registrar venda</Link></Button> : undefined} />
      <form action="/sales" method="get" className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end">
        <div><label htmlFor="mes" className="text-xs font-medium">Mês</label><Input id="mes" name="mes" type="month" defaultValue={month} /></div>
        <div className="flex-1"><label htmlFor="q" className="text-xs font-medium">Empresa</label><Input id="q" name="q" defaultValue={q} placeholder="Nome da empresa" /></div>
        <div className="sm:w-48"><label htmlFor="seller" className="text-xs font-medium">Vendedor</label>
          <NativeSelect id="seller" name="seller" defaultValue={seller ?? ""}><option value="">Todos</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</NativeSelect>
        </div>
        <Button type="submit" variant="secondary">Filtrar</Button>
      </form>
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Card><CardHeader><CardDescription>Novo MRR · {label}</CardDescription><CardTitle className="text-2xl">{formatCurrency(sumMrr)}</CardTitle></CardHeader></Card>
        <Card><CardHeader><CardDescription>Projetos · {label}</CardDescription><CardTitle className="text-2xl">{formatCurrency(sumOne)}</CardTitle></CardHeader></Card>
        <Card><CardHeader><CardDescription>Vendas confirmadas</CardDescription><CardTitle className="text-2xl">{ok.length}</CardTitle></CardHeader></Card>
      </div>
      <Card>
        <CardContent className="p-0 sm:p-2">
          {!data?.length ? <EmptyState icon={ShoppingBag} title="Nenhuma venda neste filtro" description="Registre vendas a partir da negociação, da proposta ou da ficha da empresa." /> : (
            <Table className="min-w-[760px]">
              <THead><TR><TH>Data</TH><TH>Empresa</TH><TH>Vendedor</TH><TH className="text-right">Fee mensal</TH><TH className="text-right">Projeto</TH><TH>Status</TH></TR></THead>
              <TBody>
                {data.map((x) => {
                  const c = x.company as unknown as { id: string; legal_name: string; trade_name: string | null } | null;
                  return (
                    <TR key={x.id}>
                      <TD className="whitespace-nowrap">{formatDate(x.sold_at)}</TD>
                      <TD>{c ? <Link href={`/companies/${c.id}`} className="font-semibold hover:underline">{companyName(c)}</Link> : "—"}{x.notes && <p className="max-w-xs truncate text-xs text-muted-foreground" title={x.notes}>{x.notes}</p>}</TD>
                      <TD>{(x.seller as unknown as { full_name: string } | null)?.full_name ?? "—"}</TD>
                      <TD className="text-right tabular-nums">{formatCurrency(Number(x.recurring_amount))}</TD>
                      <TD className="text-right tabular-nums">{formatCurrency(Number(x.one_time_amount))}</TD>
                      <TD>{x.status === "cancelada" ? <Badge variant="outline">Cancelada</Badge> : <div className="flex items-center gap-1"><Badge variant="success">Confirmada</Badge>{canCancel && <CancelSale id={x.id} />}</div>}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
