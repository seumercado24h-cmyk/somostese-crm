import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ListPlus, RefreshCw, Sparkles, Star } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { HealthBadge } from "@/components/cs/health-badge";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { HEALTH, JOURNEY_ORDER, JOURNEY_STAGES, SUCCESS_STATUS, SUCCESS_TYPES, type JourneyStage } from "@/lib/validation/cs";
import { companyName, loadMembers } from "@/modules/commercial/queries";
import { fmtLocal } from "@/modules/operations/queries";
import { FACTOR_LABELS, brl, fmtDate, isStale, type Factors, type HealthStatus } from "@/modules/cs/queries";
import { createPreventiveTask, recalculateHealth, startJourney, toggleStrategic } from "@/modules/cs/actions";
import { ActionStatusForm, AdvanceForm, SuccessActionForm } from "./cs-forms";
import { cn } from "@/lib/utils";

export const metadata = { title: "Customer Success" };

export default async function CsClientPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requirePermission("customer_success.read");
  const { id } = await params;
  const supabase = await createClient();
  const { data: c } = await supabase.from("companies")
    .select("id, legal_name, trade_name, status, is_strategic, customer_since, owner:profiles!companies_account_owner_id_fkey(full_name)")
    .eq("id", id).maybeSingle();
  if (!c) notFound();

  let { data: scores } = await supabase.from("health_scores").select("score, status, factors, calculated_at").eq("company_id", id).order("calculated_at", { ascending: false }).limit(12);
  if (c.status === "cliente" && isStale(scores?.[0]?.calculated_at)) {
    await supabase.rpc("recalculate_health", { p_company: id });
    ({ data: scores } = await supabase.from("health_scores").select("score, status, factors, calculated_at").eq("company_id", id).order("calculated_at", { ascending: false }).limit(12).gte("score", 0));
  }
  const [{ data: journeys }, { data: actions }, { data: subs }, members] = await Promise.all([
    supabase.from("customer_journeys").select("id, stage, status, started_at, completed_at, due_date, notes").eq("company_id", id).order("started_at", { ascending: true }),
    supabase.from("success_actions").select("id, type, title, description, status, due_date, satisfaction, reason, created_at, completed_at, owner:profiles!success_actions_owner_id_fkey(full_name)").eq("company_id", id).order("created_at", { ascending: false }).limit(50),
    supabase.from("subscriptions").select("monthly_amount").eq("company_id", id).eq("status", "ativa"),
    loadMembers(),
  ]);

  const last = scores?.[0];
  const factors = (last?.factors ?? {}) as Factors;
  const current = journeys?.find((j) => j.status === "em_andamento");
  const doneStages = new Set(journeys?.filter((j) => j.status === "concluida").map((j) => j.stage));
  const nextStage = current ? JOURNEY_ORDER[JOURNEY_ORDER.indexOf(current.stage as JourneyStage) + 1] ?? null : null;
  const today = new Date().toISOString().slice(0, 10);
  const canUpdate = s.permissions.has("customer_success.update");
  const canCreate = s.permissions.has("customer_success.create");
  const mrr = (subs ?? []).reduce((a, x) => a + Number(x.monthly_amount), 0);
  const open = actions?.filter((a) => a.status === "pendente" || a.status === "em_andamento") ?? [];
  const closed = actions?.filter((a) => !(a.status === "pendente" || a.status === "em_andamento")) ?? [];

  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground"><Link href="/customer-success" className="hover:underline">Customer Success</Link></p>
          <h2 className="flex items-center gap-2 text-xl font-semibold">{c.is_strategic && <Star className="size-5 fill-primary text-primary" aria-label="Estratégico" />}{companyName(c)}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {(c.owner as unknown as { full_name: string } | null)?.full_name ?? "Sem responsável"}
            {c.customer_since ? ` · cliente desde ${fmtDate(c.customer_since)}` : ""}{mrr ? ` · fee ${brl(mrr)}/mês` : ""}
          </p>
          {c.status !== "cliente" && <p className="mt-2 text-sm font-medium text-destructive">Esta empresa não está como cliente ativo. A nota de saúde só é calculada para clientes.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {canUpdate && (
            <form action={toggleStrategic}>
              <input type="hidden" name="companyId" value={id} /><input type="hidden" name="value" value={c.is_strategic ? "" : "1"} />
              <Button type="submit" variant="outline"><Star aria-hidden className={cn(c.is_strategic && "fill-current")} />{c.is_strategic ? "Remover de estratégicos" : "Marcar como estratégico"}</Button>
            </form>
          )}
          {s.permissions.has("tasks.create") && (
            <form action={createPreventiveTask}><input type="hidden" name="companyId" value={id} /><Button type="submit" variant="outline"><ListPlus aria-hidden />Gerar tarefa preventiva</Button></form>
          )}
          <form action={recalculateHealth}><input type="hidden" name="companyId" value={id} /><Button type="submit" variant="outline"><RefreshCw aria-hidden />Recalcular</Button></form>
          {s.permissions.has("ai.use") && <Button asChild variant="outline"><Link href={`/ai?tipo=cliente&id=${id}`}><Sparkles aria-hidden />Analisar com IA</Link></Button>}
          <Button asChild variant="ghost"><Link href={`/companies/${id}`}>Ficha da empresa</Link></Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-3">Health Score <HealthBadge status={(last?.status as HealthStatus) ?? null} score={last?.score ?? null} previous={scores?.[1]?.score} /></CardTitle>
            <CardDescription>{last ? `Calculado em ${fmtLocal(last.calculated_at)}` : "Ainda sem cálculo."}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {Object.entries(FACTOR_LABELS).map(([key, meta]) => {
              const f = factors[key];
              if (!f) return key === "financeiro" ? <p key={key} className="text-xs text-muted-foreground">Inadimplência entra na conta quando houver faturas lançadas no Financeiro.</p> : null;
              return (
                <div key={key} className="grid gap-1">
                  <div className="flex items-baseline justify-between gap-2 text-sm"><span className="font-medium">{meta.label}</span><span className="tabular-nums text-muted-foreground">{f.valor}/100</span></div>
                  <Progress value={f.valor} label={meta.label} tone="solid" className={cn(f.valor < 40 && "[&>div]:bg-destructive", f.valor >= 40 && f.valor < 70 && "[&>div]:bg-warning", f.valor >= 70 && "[&>div]:bg-success")} />
                  <p className="text-xs text-muted-foreground">{meta.detail(f)}</p>
                </div>
              );
            })}
            {scores && scores.length > 1 && (
              <div>
                <p className="mb-2 text-xs font-semibold text-muted-foreground">Histórico</p>
                <div className="flex h-16 items-end gap-1" aria-label="Histórico da nota">
                  {[...scores].reverse().map((h) => (
                    <div key={h.calculated_at} title={`${h.score} em ${fmtLocal(h.calculated_at)}`} className={cn("w-full rounded-t", h.status === "verde" ? "bg-success" : h.status === "amarelo" ? "bg-warning" : "bg-destructive")} style={{ height: `${Math.max(6, h.score)}%` }} />
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Jornada do cliente</CardTitle><CardDescription>Etapas do Método TESE: Território, Estratégia, Sistema e Evolução.</CardDescription></CardHeader>
          <CardContent className="grid gap-4">
            <ol className="grid gap-1.5">
              {JOURNEY_ORDER.map((st) => {
                const isCurrent = current?.stage === st;
                const done = doneStages.has(st) && !isCurrent;
                return (
                  <li key={st} className={cn("flex items-center gap-2 rounded-md px-2 py-1 text-sm", isCurrent && "bg-primary/10 font-semibold")}>
                    <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px]", done && "border-success bg-success text-success-foreground", isCurrent && "border-primary bg-primary text-primary-foreground")}>
                      {done ? <Check className="size-3" aria-hidden /> : null}
                    </span>
                    <span className="flex-1">{JOURNEY_STAGES[st].label}<span className="ml-1 text-xs font-normal text-muted-foreground">· {JOURNEY_STAGES[st].step}</span></span>
                    {isCurrent && current?.due_date && <span className={cn("text-xs", current.due_date < today ? "text-destructive" : "text-muted-foreground")}>{current.due_date < today ? "atrasada · " : "até "}{fmtDate(current.due_date)}</span>}
                    {done && <span className="sr-only">concluída</span>}
                  </li>
                );
              })}
            </ol>
            {current && canUpdate && <AdvanceForm companyId={id} stageLabel={JOURNEY_STAGES[current.stage as JourneyStage].label} nextLabel={nextStage ? JOURNEY_STAGES[nextStage].label : null} />}
            {!current && c.status === "cliente" && canCreate && (
              <form action={startJourney}><input type="hidden" name="companyId" value={id} /><Button type="submit" size="sm">Iniciar acompanhamento recorrente</Button></form>
            )}
            {journeys?.some((j) => j.notes) && (
              <details className="text-sm"><summary className="cursor-pointer text-xs font-semibold text-muted-foreground">Anotações das etapas</summary>
                <ul className="mt-2 grid gap-2">{journeys.filter((j) => j.notes).map((j) => <li key={j.id}><span className="font-medium">{JOURNEY_STAGES[j.stage as JourneyStage].label}:</span> {j.notes}</li>)}</ul>
              </details>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        {canCreate && (
          <Card>
            <CardHeader><CardTitle>Registrar</CardTitle><CardDescription>Plano de ação, alerta de risco, oportunidade de expansão ou feedback do cliente.</CardDescription></CardHeader>
            <CardContent><SuccessActionForm companyId={id} members={members} /></CardContent>
          </Card>
        )}
        <Card>
          <CardHeader><CardTitle>Ações em aberto ({open.length})</CardTitle></CardHeader>
          <CardContent className="grid gap-3">
            {!open.length && <p className="text-sm text-muted-foreground">Nada pendente para este cliente.</p>}
            {open.map((a) => (
              <div key={a.id} className="grid gap-2 rounded-[var(--radius-control)] border border-border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={a.type === "risco" ? "destructive" : a.type === "expansao" ? "success" : "neutral"}>{SUCCESS_TYPES[a.type as keyof typeof SUCCESS_TYPES]}</Badge>
                  <span className="font-semibold">{a.title}</span>
                </div>
                {a.description && <p className="whitespace-pre-line text-sm text-muted-foreground">{a.description}</p>}
                <p className={cn("text-xs text-muted-foreground", a.due_date && a.due_date < today && "font-semibold text-destructive")}>
                  {(a.owner as unknown as { full_name: string } | null)?.full_name ?? "Sem responsável"}{a.due_date ? ` · prazo ${fmtDate(a.due_date)}` : ""}
                </p>
                {canUpdate && <ActionStatusForm id={a.id} status={a.status} />}
              </div>
            ))}
            {!!closed.length && (
              <details>
                <summary className="cursor-pointer text-sm font-semibold">Histórico ({closed.length})</summary>
                <ul className="mt-2 grid gap-2">
                  {closed.map((a) => (
                    <li key={a.id} className="rounded-md bg-muted/50 p-2 text-sm">
                      <span className="text-xs text-muted-foreground">{fmtLocal(a.completed_at ?? a.created_at)} · {SUCCESS_TYPES[a.type as keyof typeof SUCCESS_TYPES]} · {SUCCESS_STATUS[a.status as keyof typeof SUCCESS_STATUS]}</span>
                      <p className="font-medium">{a.title}{a.satisfaction ? ` · nota ${a.satisfaction}/5` : ""}</p>
                      {a.reason && <p className="text-xs">Motivo: {a.reason}</p>}
                      {a.description && <p className="whitespace-pre-line text-xs text-muted-foreground">{a.description}</p>}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </CardContent>
        </Card>
      </div>
      <p className="text-xs text-muted-foreground">Faixas: {Object.values(HEALTH).map((h) => h.label).join(", ")}. Ações de risco abertas derrubam a nota até serem concluídas.</p>
    </div>
  );
}
