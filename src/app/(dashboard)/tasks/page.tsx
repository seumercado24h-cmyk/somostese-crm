import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { ListFilters, Pager, buildHref, pageFrom, str } from "@/components/data/list-filters";
import { TaskList } from "@/components/operations/task-list";
import { TaskQuickForm } from "@/components/operations/task-quick-form";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { TASK_PRIORITY } from "@/lib/validation/operations";
import { ilikeTerm, loadMembers } from "@/modules/commercial/queries";
import { TASK_SELECT, toLocalInput, toTaskItems, type TaskRow } from "@/modules/operations/queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Tarefas" };
const PAGE = 50;
const VIEWS = { abertas: "Abertas", atrasadas: "Atrasadas", hoje: "Para hoje", concluidas: "Concluídas" } as const;

export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("tasks.read");
  const sp = await searchParams;
  const q = str(sp.q);
  const priority = str(sp.priority);
  const view = (str(sp.view) ?? "abertas") as keyof typeof VIEWS;
  const readAll = s.permissions.has("tasks.read_all");
  const who = readAll ? str(sp.who) ?? "minhas" : "minhas";
  const page = pageFrom(sp.page);
  const me = s.profile.id;
  const nowLocal = toLocalInput(new Date().toISOString());
  const today = nowLocal.slice(0, 10);
  const endOfToday = new Date(`${today}T23:59:59-03:00`).toISOString();
  const nowIso = new Date(`${nowLocal}:00-03:00`).toISOString();

  const supabase = await createClient();
  let query = supabase.from("tasks").select(TASK_SELECT, { count: "exact" });
  if (view === "concluidas") query = query.eq("status", "concluida").order("completed_at", { ascending: false });
  else {
    query = query.in("status", ["pendente", "em_andamento"]).order("due_at", { ascending: true, nullsFirst: false }).order("created_at");
    if (view === "atrasadas") query = query.lt("due_at", nowIso);
    if (view === "hoje") query = query.lte("due_at", endOfToday);
  }
  if (who === "minhas") query = query.eq("assignee_id", me);
  if (priority) query = query.eq("priority", priority);
  if (q) query = query.ilike("title", ilikeTerm(q));
  const { data, count, error } = await query.range((page - 1) * PAGE, page * PAGE - 1);
  if (error) throw new Error(error.message);

  const [{ count: lateCount }, members] = await Promise.all([
    (() => { let c = supabase.from("tasks").select("id", { count: "exact", head: true }).in("status", ["pendente", "em_andamento"]).lt("due_at", nowIso); if (who === "minhas") c = c.eq("assignee_id", me); return c; })(),
    loadMembers(),
  ]);
  const items = toTaskItems((data ?? []) as unknown as TaskRow[], nowLocal);
  const tab = (v: string) => buildHref("/tasks", { view: v === "abertas" ? undefined : v, who: who === "minhas" ? undefined : who, q, priority });

  return (
    <div className="mx-auto grid max-w-5xl gap-4">
      <PageHeader title="Tarefas" description="O que cada um precisa fazer, com prazo e prioridade. Marque a caixa para concluir." />
      {sp.criada && <Alert type="success">Tarefa criada.</Alert>}
      {sp.excluida && <Alert type="success">Tarefa excluída.</Alert>}
      {s.permissions.has("tasks.create") && <TaskQuickForm members={members} me={me} canAssign={readAll} returnTo="/tasks" />}
      <nav aria-label="Filtro de tarefas" className="flex flex-wrap gap-1">
        {Object.entries(VIEWS).map(([k, l]) => (
          <Link key={k} href={tab(k)} aria-current={view === k ? "page" : undefined}
            className={cn("rounded-full px-3 py-1.5 text-sm font-medium", view === k ? "bg-brand-black text-brand-cream" : "bg-card text-foreground hover:bg-muted")}>
            {l}{k === "atrasadas" && (lateCount ?? 0) > 0 && <span className="ml-1.5 rounded-full bg-destructive px-1.5 text-xs text-destructive-foreground">{lateCount}</span>}
          </Link>
        ))}
      </nav>
      <ListFilters action="/tasks" q={q} placeholder="Buscar tarefa" clearHref={buildHref("/tasks", { view: view === "abertas" ? undefined : view })} hidden={{ view: view === "abertas" ? undefined : view }}
        selects={[
          ...(readAll ? [{ name: "who", label: "De quem", value: who === "minhas" ? undefined : who, options: [{ value: "equipe", label: "Toda a equipe" }] }] : []),
          { name: "priority", label: "Prioridade", value: priority, options: Object.entries(TASK_PRIORITY).map(([value, label]) => ({ value, label })) },
        ]} />
      <Card>
        <CardHeader className="pb-0"><CardTitle className="text-base">{VIEWS[view] ?? "Abertas"} · {who === "minhas" ? "minhas" : "equipe"} ({count ?? 0})</CardTitle></CardHeader>
        <CardContent className="p-2 sm:p-4">
          <TaskList tasks={items} canUpdate={s.permissions.has("tasks.update")} empty={view === "atrasadas" ? "Nada atrasado. 👏" : "Nenhuma tarefa aqui."} />
        </CardContent>
      </Card>
      <Pager page={page} pageSize={PAGE} total={count ?? 0} hrefFor={(n) => buildHref("/tasks", { view, who, q, priority, page: n })} />
    </div>
  );
}
