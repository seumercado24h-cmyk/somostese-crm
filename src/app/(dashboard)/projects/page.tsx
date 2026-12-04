import Link from "next/link";
import { CalendarClock, FolderKanban, ListChecks, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { ListFilters, Pager, buildHref, pageFrom, str } from "@/components/data/list-filters";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { PROJECT_STATUS, PROJECT_STATUS_VARIANT } from "@/lib/validation/operations";
import { formatDate, todayIso } from "@/lib/formatting";
import { companyName, ilikeTerm, loadMembers } from "@/modules/commercial/queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Projetos" };
const PAGE = 24;
const OPEN = ["planejamento", "em_andamento", "pausado"];

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("projects.read");
  const sp = await searchParams;
  const q = str(sp.q);
  const status = str(sp.status);
  const manager = str(sp.manager);
  const page = pageFrom(sp.page);
  const supabase = await createClient();
  let query = supabase
    .from("projects")
    .select("id, name, status, start_date, due_date, company:companies(id, legal_name, trade_name), manager:profiles!projects_manager_id_fkey(full_name)", { count: "exact" })
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  query = status ? query.eq("status", status) : query.in("status", OPEN);
  if (manager) query = query.eq("manager_id", manager);
  if (q) query = query.ilike("name", ilikeTerm(q));
  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  const ids = (data ?? []).map((p) => p.id);
  const [{ data: dels }, { data: tasks }, members] = await Promise.all([
    ids.length ? supabase.from("deliverables").select("project_id, status").in("project_id", ids) : Promise.resolve({ data: [] as { project_id: string; status: string }[] }),
    ids.length ? supabase.from("tasks").select("project_id, status").in("project_id", ids).in("status", ["pendente", "em_andamento"]) : Promise.resolve({ data: [] as { project_id: string; status: string }[] }),
    loadMembers(),
  ]);
  const today = todayIso();
  const stats = (id: string) => {
    const ds = (dels ?? []).filter((d) => d.project_id === id);
    const done = ds.filter((d) => d.status === "entregue" || d.status === "aprovado").length;
    return { total: ds.length, done, waiting: ds.filter((d) => d.status === "aguardando_aprovacao").length, openTasks: (tasks ?? []).filter((t) => t.project_id === id).length };
  };

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Projetos" description="Tudo que a TESE está executando para cada cliente: prazo, responsável, entregas e tarefas."
        actions={s.permissions.has("projects.create") ? <Button asChild><Link href="/projects/new"><Plus aria-hidden />Novo projeto</Link></Button> : undefined} />
      {sp.excluido && <Alert type="success">Projeto excluído.</Alert>}
      <ListFilters action="/projects" q={q} placeholder="Buscar projeto" clearHref="/projects"
        selects={[
          { name: "status", label: "Status", value: status, options: Object.entries(PROJECT_STATUS).map(([value, label]) => ({ value, label })) },
          { name: "manager", label: "Responsável", value: manager, options: members.map((m) => ({ value: m.id, label: m.name })) },
        ]} />
      {!status && <p className="mb-3 text-xs text-muted-foreground">Mostrando projetos em aberto. Use o filtro de status para ver concluídos ou cancelados.</p>}
      {!data?.length ? (
        <Card><CardContent><EmptyState icon={FolderKanban} title="Nenhum projeto" description="Crie um projeto para organizar as entregas e tarefas de um cliente." /></CardContent></Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((p) => {
            const st = stats(p.id);
            const pct = st.total ? (st.done / st.total) * 100 : 0;
            const late = p.due_date && p.due_date < today && OPEN.includes(p.status);
            const mgr = p.manager as unknown as { full_name: string } | null;
            return (
              <li key={p.id}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardContent className="grid gap-3 pt-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link href={`/projects/${p.id}`} className="font-semibold hover:text-primary hover:underline">{p.name}</Link>
                        <p className="truncate text-sm text-muted-foreground">{companyName(p.company as unknown as { legal_name: string; trade_name: string | null })}</p>
                      </div>
                      <Badge variant={PROJECT_STATUS_VARIANT[p.status as keyof typeof PROJECT_STATUS_VARIANT]}>{PROJECT_STATUS[p.status as keyof typeof PROJECT_STATUS]}</Badge>
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs"><span>Entregas</span><span className="tabular-nums">{st.done}/{st.total}</span></div>
                      <Progress value={pct} label={`Entregas concluídas de ${p.name}`} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {p.due_date && <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5", late ? "bg-destructive text-destructive-foreground" : "bg-muted text-foreground")}><CalendarClock className="size-3" aria-hidden />{late ? "Atrasado · " : ""}{formatDate(p.due_date)}</span>}
                      <span className="inline-flex items-center gap-1"><ListChecks className="size-3" aria-hidden />{st.openTasks} tarefa{st.openTasks === 1 ? "" : "s"} aberta{st.openTasks === 1 ? "" : "s"}</span>
                      {st.waiting > 0 && <Badge variant="warning">{st.waiting} com o cliente</Badge>}
                      {mgr && <span>· {mgr.full_name}</span>}
                    </div>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <Pager page={page} pageSize={PAGE} total={count ?? 0} hrefFor={(n) => buildHref("/projects", { q, status, manager, page: n })} />
    </div>
  );
}
