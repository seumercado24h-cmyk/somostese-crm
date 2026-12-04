import Link from "next/link";
import { Building2, Plus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ListFilters, Pager, buildHref, pageFrom, str } from "@/components/data/list-filters";
import { createClient } from "@/lib/supabase/server";
import { COMPANY_STATUS } from "@/lib/validation/commercial";
import { formatCnpj, onlyDigits } from "@/lib/validation/br";
import { formatCurrency } from "@/lib/formatting";
import { ilikeTerm, loadMembers } from "@/modules/commercial/queries";

const PAGE = 25;
export const statusVariant: Record<string, "success" | "neutral" | "outline" | "warning"> = { cliente: "success", prospect: "neutral", inativo: "outline", ex_cliente: "warning" };

type SP = Record<string, string | string[] | undefined>;

/** Lista de empresas reaproveitada por /companies e /clients. */
export async function CompaniesList({ base, searchParams, onlyClients, canCreate }: { base: string; searchParams: SP; onlyClients?: boolean; canCreate: boolean }) {
  const q = str(searchParams.q);
  const status = onlyClients ? "cliente" : str(searchParams.status);
  const owner = str(searchParams.owner);
  const page = pageFrom(searchParams.page);
  const supabase = await createClient();
  const members = await loadMembers();

  let query = supabase
    .from("companies")
    .select("id, legal_name, trade_name, cnpj, city, state, status, segment, classification, customer_since, owner:profiles!companies_account_owner_id_fkey(full_name), subscriptions(monthly_amount, status)", { count: "exact" })
    .order("legal_name")
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (status) query = query.eq("status", status);
  if (owner) query = query.eq("account_owner_id", owner);
  if (q) {
    const digits = onlyDigits(q);
    const t = ilikeTerm(q);
    query = digits.length >= 4 ? query.or(`legal_name.ilike.${t},trade_name.ilike.${t},cnpj.like.%${digits}%`) : query.or(`legal_name.ilike.${t},trade_name.ilike.${t},segment.ilike.${t},city.ilike.${t}`);
  }
  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  const total = count ?? 0;

  return (
    <>
      <ListFilters
        action={base}
        q={q}
        placeholder="Buscar por nome, CNPJ, segmento ou cidade"
        clearHref={base}
        selects={[
          ...(onlyClients ? [] : [{ name: "status", label: "Status", value: status, options: Object.entries(COMPANY_STATUS).map(([value, label]) => ({ value, label })) }]),
          { name: "owner", label: "Responsável", value: owner, options: members.map((m) => ({ value: m.id, label: m.name })) },
        ]}
      />
      <Card>
        <CardContent className="p-0 sm:p-2">
          {!data?.length ? (
            <EmptyState
              icon={Building2}
              title={q || status || owner ? "Nenhuma empresa encontrada com esses filtros" : onlyClients ? "Nenhum cliente ainda" : "Nenhuma empresa cadastrada"}
              description={onlyClients ? "Uma empresa vira cliente quando você registra uma venda para ela ou muda o status para Cliente." : "Cadastre a primeira empresa para começar a registrar contatos, negociações e vendas."}
              action={canCreate && !onlyClients ? <Button asChild><Link href="/companies/new"><Plus aria-hidden />Nova empresa</Link></Button> : undefined}
            />
          ) : (
            <Table className="min-w-[720px]">
              <THead><TR><TH>Empresa</TH><TH>CNPJ</TH><TH>Cidade</TH><TH>Responsável</TH>{onlyClients ? <TH className="text-right">Fee mensal</TH> : <TH>Status</TH>}</TR></THead>
              <TBody>
                {data.map((c) => {
                  const ownerName = (c.owner as unknown as { full_name: string } | null)?.full_name;
                  const mrr = (c.subscriptions as { monthly_amount: number; status: string }[] | null)?.filter((s) => s.status === "ativa").reduce((a, s) => a + Number(s.monthly_amount), 0) ?? 0;
                  return (
                    <TR key={c.id}>
                      <TD>
                        <Link href={`/companies/${c.id}`} className="font-semibold hover:text-primary hover:underline">{c.trade_name || c.legal_name}</Link>
                        <p className="text-xs text-muted-foreground">{c.trade_name ? c.legal_name : c.segment ?? ""}{c.classification ? ` · Classe ${c.classification}` : ""}</p>
                      </TD>
                      <TD className="whitespace-nowrap tabular-nums">{c.cnpj ? formatCnpj(c.cnpj) : "—"}</TD>
                      <TD>{c.city ? `${c.city}${c.state ? `/${c.state}` : ""}` : "—"}</TD>
                      <TD>{ownerName ?? "—"}</TD>
                      {onlyClients ? <TD className="text-right tabular-nums">{mrr ? formatCurrency(mrr) : "—"}</TD> : <TD><Badge variant={statusVariant[c.status]}>{COMPANY_STATUS[c.status as keyof typeof COMPANY_STATUS]}</Badge></TD>}
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Pager page={page} pageSize={PAGE} total={total} hrefFor={(p) => buildHref(base, { q, status: onlyClients ? undefined : status, owner, page: p })} />
    </>
  );
}
