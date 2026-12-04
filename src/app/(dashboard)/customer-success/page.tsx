import Link from "next/link";
import { HeartPulse, RefreshCw, Star } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ListFilters, str } from "@/components/data/list-filters";
import { HealthBadge } from "@/components/cs/health-badge";
import { requirePermission } from "@/lib/services/session";
import { HEALTH, JOURNEY_STAGES } from "@/lib/validation/cs";
import { loadMembers } from "@/modules/commercial/queries";
import { brl, fmtDate, loadCsClients } from "@/modules/cs/queries";
import { recalculateHealth } from "@/modules/cs/actions";
import { cn } from "@/lib/utils";

export const metadata = { title: "Customer Success" };

const ORDER = { vermelho: 0, amarelo: 1, verde: 2 } as const;

export default async function CustomerSuccessPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission("customer_success.read");
  const sp = await searchParams;
  const q = str(sp.q)?.toLowerCase();
  const health = str(sp.health);
  const owner = str(sp.owner);
  const flag = str(sp.flag);
  const [all, members] = await Promise.all([loadCsClients(), loadMembers()]);
  const today = new Date().toISOString().slice(0, 10);

  const count = (s: string) => all.filter((c) => c.status === s).length;
  const noContact = all.filter((c) => c.daysNoContact == null || c.daysNoContact > 30).length;
  const lateStage = all.filter((c) => c.stageDue && c.stageDue < today).length;
  const mrrRisk = all.filter((c) => c.status === "vermelho").reduce((a, c) => a + c.mrr, 0);

  const list = all
    .filter((c) => !q || c.name.toLowerCase().includes(q))
    .filter((c) => !health || c.status === health)
    .filter((c) => !owner || c.ownerId === owner)
    .filter((c) => flag !== "estrategicos" || c.strategic)
    .filter((c) => flag !== "sem_contato" || c.daysNoContact == null || c.daysNoContact > 30)
    .filter((c) => flag !== "etapa_atrasada" || (!!c.stageDue && c.stageDue < today))
    .filter((c) => flag !== "renovacao" || !!c.renewal)
    .sort((a, b) => (ORDER[a.status ?? "verde"] - ORDER[b.status ?? "verde"]) || ((a.score ?? 0) - (b.score ?? 0)));

  const tile = (label: string, value: string | number, href: string, tone?: string) => (
    <Link href={href} className="rounded-[var(--radius-card)] border border-border bg-card p-4 transition-colors hover:border-primary">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-bold tabular-nums", tone)}>{value}</p>
    </Link>
  );

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Customer Success" description="Saúde de cada cliente calculada com dados reais do CRM: contato, atendimento, pendências, satisfação, uso e risco."
        actions={<form action={recalculateHealth}><Button type="submit" variant="outline"><RefreshCw aria-hidden />Recalcular agora</Button></form>} />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tile("Saudáveis", count("verde"), "/customer-success?health=verde", "text-success")}
        {tile("Atenção", count("amarelo"), "/customer-success?health=amarelo", "text-[color-mix(in_srgb,var(--warning)_65%,black)]")}
        {tile("Em risco", count("vermelho"), "/customer-success?health=vermelho", "text-destructive")}
        {tile("Sem contato há 30+ dias", noContact, "/customer-success?flag=sem_contato")}
        {tile("Etapas da jornada atrasadas", lateStage, "/customer-success?flag=etapa_atrasada")}
        {tile("Receita mensal em risco", brl(mrrRisk), "/customer-success?health=vermelho")}
      </div>

      <ListFilters action="/customer-success" q={str(sp.q)} placeholder="Buscar cliente" clearHref="/customer-success"
        selects={[
          { name: "health", label: "Saúde", value: health, options: Object.entries(HEALTH).map(([value, h]) => ({ value, label: h.label })) },
          { name: "owner", label: "Responsável", value: owner, options: members.map((m) => ({ value: m.id, label: m.name })) },
          { name: "flag", label: "Mostrar", value: flag, options: [
            { value: "estrategicos", label: "Clientes estratégicos" }, { value: "sem_contato", label: "Sem contato há 30+ dias" },
            { value: "etapa_atrasada", label: "Etapa da jornada atrasada" }, { value: "renovacao", label: "Renovação nos próximos 60 dias" },
          ] },
        ]} />

      <Card>
        <CardContent className="p-0 sm:p-2">
          {!list.length ? (
            <EmptyState icon={HeartPulse} title={all.length ? "Nenhum cliente com esses filtros" : "Nenhum cliente ativo"}
              description={all.length ? "Limpe os filtros para ver toda a carteira." : "Quando uma empresa vira cliente (venda registrada), ela entra aqui com a jornada de boas-vindas."} />
          ) : (
            <Table className="min-w-[860px]">
              <THead><TR><TH>Cliente</TH><TH>Saúde</TH><TH>Último contato</TH><TH>Etapa da jornada</TH><TH>Fee mensal</TH><TH>Ações abertas</TH></TR></THead>
              <TBody>
                {list.map((c) => {
                  const late = !!c.stageDue && c.stageDue < today;
                  return (
                    <TR key={c.id}>
                      <TD>
                        <Link href={`/customer-success/${c.id}`} className="inline-flex items-center gap-1.5 font-semibold hover:text-primary hover:underline">
                          {c.strategic && <Star className="size-3.5 fill-primary text-primary" aria-label="Estratégico" />}{c.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">{c.ownerName ?? "Sem responsável"}{c.renewal ? ` · renova em ${fmtDate(c.renewal)}` : ""}</p>
                      </TD>
                      <TD><HealthBadge status={c.status} score={c.score} previous={c.previous} /></TD>
                      <TD className={cn("whitespace-nowrap text-sm", (c.daysNoContact == null || c.daysNoContact > 30) && "font-semibold text-destructive")}>
                        {c.daysNoContact == null ? "Nunca" : c.daysNoContact === 0 ? "Hoje" : `${c.daysNoContact} dia(s)`}
                      </TD>
                      <TD className="text-sm">
                        {c.stage ? JOURNEY_STAGES[c.stage].label : "—"}
                        {c.stageDue && <span className={cn("block text-xs", late ? "font-semibold text-destructive" : "text-muted-foreground")}>{late ? "atrasada desde " : "até "}{fmtDate(c.stageDue)}</span>}
                      </TD>
                      <TD className="whitespace-nowrap text-sm tabular-nums">{c.mrr ? brl(c.mrr) : "—"}</TD>
                      <TD className="text-sm tabular-nums">{c.openActions || "—"}{c.expansion ? <span className="block text-xs text-success">{c.expansion} de expansão</span> : null}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <p className="mt-3 text-xs text-muted-foreground">A nota vai de 0 a 100: 70 ou mais é saudável, 40 a 69 pede atenção e abaixo de 40 é risco. Ela é recalculada sozinha a cada 12 horas e na hora em que você registra um alerta ou feedback.</p>
    </div>
  );
}
