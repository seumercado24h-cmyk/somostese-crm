import Link from "next/link";
import { Handshake, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ListFilters, buildHref, str } from "@/components/data/list-filters";
import { KanbanBoard } from "@/components/commercial/kanban-board";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate, nowMs, todayIso } from "@/lib/formatting";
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
    .select("id, title, stage_id, amount, recurring_amount, expected_close_date, status, closed_at, lost_reason, updated_at, company:companies(id, legal_name, trade_name), owner:profiles!opportunities_owner_id_fkey(full_name)")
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
  const now = nowMs();
  const totalMrr = list.reduce((a, o) => a + Number(o.recurring_amount), 0);
  const totalOne = list.reduce((a, o) => a + Number(o.amount), 0);
  const href = (p: Record<string, string | undefined>) => buildHref("/opportunities", { tab: tab === "aberta" ? undefined : tab, q, owner, ...p });

  return (
    <div className="mx-auto max-w-[1400px]">
      {sp.nova && <Alert type="success" className="mb-4">Negociação criada no funil.</Alert>}
      <PageHeader
        title="Funil comercial"
        description="Arraste os cards entre as etapas. Solte em Ganha para registrar a venda ou em Perdida para encerrar com o motivo."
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
          <KanbanBoard
            stages={open.map((st) => ({ id: st.id, name: st.name, probability: st.probability }))}
            deals={list.map((o) => ({
              id: o.id, title: o.title, stageId: o.stage_id, companyId: (o.company as unknown as { id: string } | null)?.id ?? null,
              companyName: companyName(o.company as unknown as Co), ownerName: (o.owner as unknown as { full_name: string } | null)?.full_name ?? null,
              amount: Number(o.amount), recurring: Number(o.recurring_amount), expectedClose: o.expected_close_date,
              idleDays: Math.max(0, Math.floor((now - Date.parse(o.updated_at)) / 864e5)),
            }))}
            today={today} canMove={canUpdate} canCreate={s.permissions.has("opportunities.create")} canSell={s.permissions.has("sales.create")}
          />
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
