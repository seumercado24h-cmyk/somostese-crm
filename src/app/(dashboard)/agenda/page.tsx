import Link from "next/link";
import { ChevronLeft, ChevronRight, ListChecks, MapPin, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { str } from "@/components/data/list-filters";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_TYPES } from "@/lib/validation/operations";
import { companyName } from "@/modules/commercial/queries";
import { toLocalInput } from "@/modules/operations/queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Agenda" };
const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (s: string) => new Date(`${s}T12:00:00Z`);
const addDays = (s: string, n: number) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const toUtc = (localDay: string, time = "00:00") => new Date(`${localDay}T${time}:00-03:00`).toISOString();

export default async function AgendaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("agenda.read");
  const sp = await searchParams;
  const today = toLocalInput(new Date().toISOString()).slice(0, 10);
  const dayParam = str(sp.dia);
  const day = dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) ? dayParam : today;
  const readAll = s.permissions.has("agenda.read_all");
  const who = readAll ? str(sp.who) ?? "minha" : "minha";
  const me = s.profile.id;

  const first = `${day.slice(0, 7)}-01`;
  const gridStart = addDays(first, -utc(first).getUTCDay());
  const nextMonth = (() => { const d = utc(first); d.setUTCMonth(d.getUTCMonth() + 1); return iso(d); })();
  const prevMonth = (() => { const d = utc(first); d.setUTCMonth(d.getUTCMonth() - 1); return iso(d); })();
  const gridEnd = addDays(gridStart, 42);

  const supabase = await createClient();
  let aq = supabase.from("appointments")
    .select("id, title, type, starts_at, ends_at, location, owner_id, company:companies(legal_name, trade_name), owner:profiles!appointments_owner_id_fkey(full_name)")
    .gte("starts_at", toUtc(gridStart)).lt("starts_at", toUtc(gridEnd)).order("starts_at");
  if (who === "minha") aq = aq.eq("owner_id", me);
  let tq = supabase.from("tasks").select("id, title, due_at, status").in("status", ["pendente", "em_andamento"]).gte("due_at", toUtc(gridStart)).lt("due_at", toUtc(gridEnd));
  if (who === "minha") tq = tq.eq("assignee_id", me);
  const [{ data: appts, error }, { data: tasks }] = await Promise.all([aq, s.permissions.has("tasks.read") ? tq : Promise.resolve({ data: [] as { id: string; title: string; due_at: string; status: string }[] })]);
  if (error) throw new Error(error.message);

  const localDay = (isoTs: string) => toLocalInput(isoTs).slice(0, 10);
  const hour = (isoTs: string) => toLocalInput(isoTs).slice(11);
  const byDay = new Map<string, number>();
  for (const a of appts ?? []) byDay.set(localDay(a.starts_at), (byDay.get(localDay(a.starts_at)) ?? 0) + 1);
  const tasksByDay = new Map<string, number>();
  for (const t of tasks ?? []) tasksByDay.set(localDay(t.due_at), (tasksByDay.get(localDay(t.due_at)) ?? 0) + 1);
  const dayAppts = (appts ?? []).filter((a) => localDay(a.starts_at) === day);
  const dayTasks = (tasks ?? []).filter((t) => localDay(t.due_at) === day);
  const href = (d: string) => `/agenda?dia=${d}${who !== "minha" ? `&who=${who}` : ""}`;
  const [y, m] = first.split("-").map(Number);
  const dayLabel = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(utc(day));

  return (
    <div className="mx-auto grid max-w-6xl gap-4">
      <PageHeader title="Agenda" description="Reuniões, visitas, gravações e follow-ups da equipe, com as tarefas que vencem em cada dia."
        actions={s.permissions.has("agenda.create") ? <Button asChild><Link href={`/agenda/new?dia=${day}`}><Plus aria-hidden />Agendar</Link></Button> : undefined} />
      {sp.criado && <Alert type="success">Compromisso agendado.</Alert>}
      {sp.salvo && <Alert type="success">Compromisso atualizado.</Alert>}
      {sp.excluido && <Alert type="success">Compromisso excluído.</Alert>}
      {readAll && (
        <nav aria-label="De quem" className="flex gap-1">
          {[["minha", "Minha agenda"], ["equipe", "Equipe"]].map(([k, l]) => (
            <Link key={k} href={`/agenda?dia=${day}${k !== "minha" ? `&who=${k}` : ""}`} aria-current={who === k ? "page" : undefined}
              className={cn("rounded-full px-3 py-1.5 text-sm font-medium", who === k ? "bg-brand-black text-brand-cream" : "bg-card hover:bg-muted")}>{l}</Link>
          ))}
        </nav>
      )}
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>{cap(MONTHS[m! - 1]!)} de {y}</CardTitle>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" asChild><Link href={href(prevMonth)} aria-label="Mês anterior"><ChevronLeft aria-hidden /></Link></Button>
              <Button size="sm" variant="outline" asChild><Link href={href(today)}>Hoje</Link></Button>
              <Button size="sm" variant="ghost" asChild><Link href={href(nextMonth)} aria-label="Próximo mês"><ChevronRight aria-hidden /></Link></Button>
            </div>
          </CardHeader>
          <CardContent className="p-2 sm:p-4">
            <div className="grid grid-cols-7 text-center text-xs font-semibold uppercase text-muted-foreground">{WEEKDAYS.map((w) => <div key={w} className="py-1">{w}</div>)}</div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: 42 }, (_, i) => addDays(gridStart, i)).map((d) => {
                const n = byDay.get(d) ?? 0, t = tasksByDay.get(d) ?? 0;
                const out = d.slice(0, 7) !== first.slice(0, 7);
                return (
                  <Link key={d} href={href(d)} aria-label={`${d.split("-").reverse().join("/")}: ${n} compromisso(s), ${t} tarefa(s)`} aria-current={d === day ? "date" : undefined}
                    className={cn("flex min-h-14 flex-col items-center rounded-[var(--radius-control)] p-1 text-sm hover:bg-muted sm:min-h-20",
                      out && "text-muted-foreground/60", d === day && "bg-brand-black text-brand-cream hover:bg-brand-black", d === today && d !== day && "ring-2 ring-primary")}>
                    <span className="font-semibold">{Number(d.slice(8))}</span>
                    <span className="mt-auto flex gap-1">
                      {n > 0 && <span className={cn("rounded-full px-1.5 text-[10px] font-semibold", d === day ? "bg-primary text-primary-foreground" : "bg-primary/15 text-foreground")}>{n}</span>}
                      {t > 0 && <span className="rounded-full bg-muted px-1.5 text-[10px] text-foreground" title="tarefas">{t}✓</span>}
                    </span>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">{cap(dayLabel)}</CardTitle></CardHeader>
          <CardContent className="grid gap-3">
            {!dayAppts.length && !dayTasks.length && <p className="text-sm text-muted-foreground">Nada marcado para este dia.</p>}
            {dayAppts.map((a) => (
              <Link key={a.id} href={`/agenda/${a.id}`} className="rounded-[var(--radius-control)] border border-border p-3 hover:bg-muted">
                <p className="text-xs font-semibold text-muted-foreground">{hour(a.starts_at)}{a.ends_at ? `–${hour(a.ends_at)}` : ""} · {APPOINTMENT_TYPES[a.type as keyof typeof APPOINTMENT_TYPES]}</p>
                <p className="font-semibold">{a.title}</p>
                <p className="text-xs text-muted-foreground">
                  {a.company ? companyName(a.company as unknown as { legal_name: string; trade_name: string | null }) : ""}
                  {who !== "minha" && (a.owner as unknown as { full_name: string } | null) ? ` · ${(a.owner as unknown as { full_name: string }).full_name}` : ""}
                </p>
                {a.location && <p className="mt-1 flex items-center gap-1 text-xs"><MapPin className="size-3" aria-hidden />{a.location}</p>}
              </Link>
            ))}
            {dayTasks.length > 0 && (
              <div className="grid gap-1 border-t border-border pt-3">
                <p className="flex items-center gap-1 text-xs font-semibold uppercase text-muted-foreground"><ListChecks className="size-3.5" aria-hidden />Tarefas que vencem</p>
                {dayTasks.map((t) => <Link key={t.id} href={`/tasks/${t.id}`} className="text-sm hover:underline">{t.title} <Badge variant="outline" className="ml-1">{hour(t.due_at)}</Badge></Link>)}
              </div>
            )}
            {s.permissions.has("agenda.create") && <Button size="sm" variant="outline" asChild><Link href={`/agenda/new?dia=${day}`}><Plus aria-hidden />Agendar neste dia</Link></Button>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
