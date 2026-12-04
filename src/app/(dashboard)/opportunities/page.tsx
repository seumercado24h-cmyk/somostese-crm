import Link from "next/link";
import { Handshake, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ListFilters, buildHref, str } from "@/components/data/list-filters";
import { StageMove } from "@/components/commercial/stage-move";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate, todayIso } from "@/lib/formatting";
import { companyName, ilikeTerm, loadMembers, loadStages } from "@/modules/commercial/queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Funil comercial" };
const TABS = [{ key: "aberta", label: "Funil" }, { key: "ganha", label: "Ganhas" }, { key: "perdida", label: "Perdidas" }];
type Co = { legal_name: string; trade_name: string | null } | null;

export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("opportunities.read");
  const sp = await searchParams;
  const tab = str(sp.tab) ?? "aberta";
  const q = str(sp.q);
  const owner = str(sp.owner);
  const canUpdate = s.permissions.has("opportunities.update");
  const supabase = await createClient();

  let query = supabase
    .from("opportunities")
    .select("id, title, stage_id, amount, recurring_amount, expected_close_date, status, closed_at, lost_reason, updated_at, company:companies(legal_name, trade_name), owner:profiles!opportunities_owner_id_fkey(full_name)")
    .eq("status", tab)
    .order(tab === "aberta" ? "updated_at" : "closed_at", { ascending: false })
    .limit(tab === "aberta" ? 500 : 200);
  if (owner) query = query.eq("owner_id", owner);
  if (q) query = query.ilike("title", ilikeTerm(q));
  const [{ data, error }, stages, members] = await Promise.all([query, loadStages(), loadMembers()]);
  if (error) throw new Error(error.message);
  const open = stages.filter((x) => !x.is_won && !x.is_lost);
  const list = data ?? [];
  const today = todayIso();
  const totalMrr = list.reduce((a, o) => a + Number(o.recurring_amount), 0);
  const totalOne = list.reduce((a, o) => a + Number(o.amount), 0);
  const href = (p: Record<string, string | undefined>) => buildHref("/opportunities", { tab: tab === "aberta" ? undefined : tab, q, owner, ...p });

  return (
    <div className="mx-auto max-w-[1400px]">
      {sp.nova && <Alert type="success" className="mb-4">Negociação criada no funil.</Alert>}
      <PageHeader
        title="Funil comercial"
        description="Negociações em andamento por etapa. Troque a etapa no próprio card. Para fechar, abra a negociação e registre a venda."
        actions={s.permissions.has("opportunities.create") ? <Button asChild><Link href="/opportunities/new"><Plus aria-hidden />Nova negociação</Link></Button> : undefined}
      />
      <nav aria-label="Situação" className="mb-4 flex gap-1">
        {TABS.map((t) => (
          <Link key={t.key} href={href({ tab: t.key === "aberta" ? undefined : t.key })} aria-current={tab === t.key ? "page" : undefined}
            className={cn("rounded-full px-3 py-1.5 text-sm font-medium", tab === t.key ? "bg-brand-black text-brand-cream" : "text-muted-foreground hover:bg-muted")}>{t.label}</Link>
        ))}
      </nav>
      <ListFilters action="/opportunities" q={q} placeholder="Buscar pelo título da negociação" clearHref={href({ q: undefined, owner: undefined })}
        hidden={{ tab: tab === "aberta" ? undefined : tab }}
        selects={[{ name: "owner", label: "Responsável", value: owner, options: members.map((m) => ({ value: m.id, label: m.name })) }]} />
      <p className="mb-4 text-sm text-muted-foreground">
        {list.length} negociação(ões) · fee mensal <strong className="text-foreground">{formatCurrency(totalMrr)}</strong> · projetos <strong className="text-foreground">{formatCurrency(totalOne)}</strong>
      </p>

      {tab === "aberta" ? (
        !list.length ? (
          <Card><EmptyState icon={Handshake} title="Nenhuma negociação em aberto" description="Crie uma negociação a partir de uma empresa ou converta um lead qualificado." /></Card>
        ) : (
          <div className="-mx-4 overflow-x-auto px-4 pb-4">
            <div className="flex gap-3" style={{ minWidth: `${open.length * 272}px` }}>
              {open.map((st) => {
                const items = list.filter((o) => o.stage_id === st.id);
                const sum = items.reduce((a, o) => a + Number(o.recurring_amount) + Number(o.amount), 0);
                return (
                  <section key={st.id} aria-label={st.name} className="flex w-64 shrink-0 flex-col rounded-[var(--radius-card)] bg-muted/60 p-2">
                    <header className="mb-2 px-1">
                      <p className="flex items-center justify-between text-sm font-semibold">{st.name}<span className="rounded-full bg-card px-2 text-xs">{items.length}</span></p>
                      <p className="text-xs text-muted-foreground">{st.probability}% · {formatCurrency(sum)}</p>
                    </header>
                    <ul className="grid gap-2">
                      {items.map((o) => {
                        const late = o.expected_close_date && o.expected_close_date < today;
                        return (
                          <li key={o.id} className="rounded-[var(--radius-control)] border border-border bg-card p-3 shadow-sm">
                            <Link href={`/opportunities/${o.id}`} className="block text-sm font-semibold leading-snug hover:text-primary hover:underline">{o.title}</Link>
                            <p className="truncate text-xs text-muted-foreground">{companyName(o.company as unknown as Co)}</p>
                            <p className="mt-1 text-xs">
                              {Number(o.recurring_amount) > 0 && <span className="font-semibold">{formatCurrency(Number(o.recurring_amount))}/mês</span>}
                              {Number(o.recurring_amount) > 0 && Number(o.amount) > 0 && " + "}
                              {Number(o.amount) > 0 && <span className="font-semibold">{formatCurrency(Number(o.amount))}</span>}
                            </p>
                            <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                              {(o.owner as unknown as { full_name: string } | null)?.full_name?.split(" ")[0] ?? "Sem responsável"}
                              {o.expected_close_date && <Badge variant={late ? "destructive" : "outline"}>{late ? "atrasada " : ""}{formatDate(o.expected_close_date)}</Badge>}
                            </p>
                            {canUpdate && <div className="mt-2"><StageMove id={o.id} stages={open} current={st.id} title={o.title} /></div>}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          </div>
        )
      ) : (
        <Card>
          <CardContent className="p-0 sm:p-2">
            {!list.length ? <EmptyState icon={Handshake} title={tab === "ganha" ? "Nenhuma negociação ganha ainda" : "Nenhuma negociação perdida"} /> : (
              <Table className="min-w-[720px]">
                <THead><TR><TH>Negociação</TH><TH>Responsável</TH><TH>Valores</TH><TH>Encerrada em</TH>{tab === "perdida" && <TH>Motivo</TH>}</TR></THead>
                <TBody>
                  {list.map((o) => (
                    <TR key={o.id}>
                      <TD><Link href={`/opportunities/${o.id}`} className="font-semibold hover:text-primary hover:underline">{o.title}</Link><p className="text-xs text-muted-foreground">{companyName(o.company as unknown as Co)}</p></TD>
                      <TD>{(o.owner as unknown as { full_name: string } | null)?.full_name ?? "—"}</TD>
                      <TD className="whitespace-nowrap">{formatCurrency(Number(o.recurring_amount))}/mês<p className="text-xs text-muted-foreground">+ {formatCurrency(Number(o.amount))} projeto</p></TD>
                      <TD>{o.closed_at ? formatDate(o.closed_at) : "—"}</TD>
                      {tab === "perdida" && <TD className="max-w-xs text-sm">{o.lost_reason}</TD>}
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
