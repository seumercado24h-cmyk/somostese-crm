import Link from "next/link";
import { Briefcase, Star } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { HealthBadge } from "@/components/cs/health-badge";
import { requirePermission } from "@/lib/services/session";
import { brl, fmtDate, loadCsClients, type CsClient } from "@/modules/cs/queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Carteira" };

export default async function PortfolioPage() {
  await requirePermission("customer_success.read");
  const all = await loadCsClients();
  const groups = new Map<string, { name: string; ownerId: string | null; clients: CsClient[] }>();
  for (const c of all) {
    const k = c.ownerId ?? "none";
    const g = groups.get(k) ?? { name: c.ownerName ?? "Sem responsável", ownerId: c.ownerId, clients: [] };
    g.clients.push(c);
    groups.set(k, g);
  }
  const rows = [...groups.values()].map((g) => ({
    ...g,
    mrr: g.clients.reduce((a, c) => a + c.mrr, 0),
    risk: g.clients.filter((c) => c.status === "vermelho"),
    attention: g.clients.filter((c) => c.status === "amarelo").length,
    noContact: g.clients.filter((c) => c.daysNoContact == null || c.daysNoContact > 30).length,
    renewals: g.clients.filter((c) => c.renewal).length,
    expansion: g.clients.reduce((a, c) => a + c.expansion, 0),
    avg: Math.round(g.clients.reduce((a, c) => a + (c.score ?? 0), 0) / g.clients.length),
  })).sort((a, b) => b.mrr - a.mrr);
  const total = all.reduce((a, c) => a + c.mrr, 0);
  const watch = all.filter((c) => c.status === "vermelho" || c.renewal || c.expansion || c.daysNoContact == null || c.daysNoContact > 30)
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Carteira" description={`${all.length} cliente(s) ativo(s), ${brl(total)} de fee mensal. Agrupado por responsável pela conta.`} />
      {!all.length ? (
        <Card><CardContent><EmptyState icon={Briefcase} title="Carteira vazia" description="Os clientes aparecem aqui assim que uma venda é registrada." /></CardContent></Card>
      ) : (
        <div className="grid gap-5">
          <Card>
            <CardContent className="p-0 sm:p-2">
              <Table className="min-w-[820px]">
                <THead><TR><TH>Responsável</TH><TH>Clientes</TH><TH>Fee mensal</TH><TH>Nota média</TH><TH>Em risco</TH><TH>Atenção</TH><TH>Sem contato 30+ dias</TH><TH>Renovações (60 dias)</TH><TH>Expansão</TH></TR></THead>
                <TBody>
                  {rows.map((r) => (
                    <TR key={r.ownerId ?? "none"}>
                      <TD className="font-semibold">{r.ownerId ? <Link href={`/customer-success?owner=${r.ownerId}`} className="hover:text-primary hover:underline">{r.name}</Link> : r.name}</TD>
                      <TD className="tabular-nums">{r.clients.length}</TD>
                      <TD className="whitespace-nowrap tabular-nums">{brl(r.mrr)}<span className="block text-xs text-muted-foreground">{total ? Math.round((r.mrr / total) * 100) : 0}% do total</span></TD>
                      <TD className="tabular-nums">{r.avg}</TD>
                      <TD className={cn("tabular-nums", r.risk.length && "font-semibold text-destructive")}>{r.risk.length}{r.risk.length ? <span className="block text-xs font-normal">{brl(r.risk.reduce((a, c) => a + c.mrr, 0))}</span> : null}</TD>
                      <TD className="tabular-nums">{r.attention}</TD>
                      <TD className={cn("tabular-nums", r.noContact && "font-semibold text-destructive")}>{r.noContact}</TD>
                      <TD className="tabular-nums">{r.renewals}</TD>
                      <TD className={cn("tabular-nums", r.expansion && "font-semibold text-success")}>{r.expansion}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Precisam de atenção</CardTitle></CardHeader>
            <CardContent className="p-0 sm:p-2">
              {!watch.length ? <p className="px-4 pb-4 text-sm text-muted-foreground">Nenhum cliente em risco, sem contato, renovando ou com expansão aberta.</p> : (
                <Table className="min-w-[760px]">
                  <THead><TR><TH>Cliente</TH><TH>Saúde</TH><TH>Por quê</TH><TH>Fee mensal</TH><TH>Responsável</TH></TR></THead>
                  <TBody>
                    {watch.map((c) => (
                      <TR key={c.id}>
                        <TD><Link href={`/customer-success/${c.id}`} className="inline-flex items-center gap-1.5 font-semibold hover:text-primary hover:underline">{c.strategic && <Star className="size-3.5 fill-primary text-primary" aria-label="Estratégico" />}{c.name}</Link></TD>
                        <TD><HealthBadge status={c.status} score={c.score} previous={c.previous} /></TD>
                        <TD className="text-sm">{[
                          c.status === "vermelho" && "Nota em risco",
                          (c.daysNoContact == null || c.daysNoContact > 30) && (c.daysNoContact == null ? "Nunca teve contato registrado" : `${c.daysNoContact} dias sem contato`),
                          c.renewal && `Renova em ${fmtDate(c.renewal)}`,
                          c.expansion && `${c.expansion} oportunidade(s) de expansão`,
                        ].filter(Boolean).join(" · ")}</TD>
                        <TD className="whitespace-nowrap tabular-nums">{c.mrr ? brl(c.mrr) : "—"}</TD>
                        <TD className="text-sm">{c.ownerName ?? "—"}</TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
