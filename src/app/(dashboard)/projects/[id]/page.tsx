import Link from "next/link";
import { notFound } from "next/navigation";
import { PackageCheck, Plus } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { TaskList } from "@/components/operations/task-list";
import { TaskQuickForm } from "@/components/operations/task-quick-form";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { DELIVERABLE_STATUS, DELIVERABLE_STATUS_VARIANT, PROJECT_STATUS, PROJECT_STATUS_VARIANT } from "@/lib/validation/operations";
import { formatDate, todayIso } from "@/lib/formatting";
import { companyName, loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";
import { TASK_SELECT, loadContractOptions, toLocalInput, toTaskItems, type TaskRow } from "@/modules/operations/queries";
import { deleteProject } from "@/modules/operations/projects";
import { ProjectForm } from "../project-form";

export const metadata = { title: "Projeto" };

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("projects.read");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects")
    .select("*, company:companies(id, legal_name, trade_name), manager:profiles!projects_manager_id_fkey(full_name), contract:contracts(id, title, number, monthly_value)")
    .eq("id", id).maybeSingle();
  if (!p) notFound();
  const canTasks = s.permissions.has("tasks.read");
  const [{ data: dels }, tasksRes, members] = await Promise.all([
    supabase.from("deliverables").select("id, title, type, status, due_date, assignee:profiles!deliverables_assignee_id_fkey(full_name)").eq("project_id", id).order("due_date", { ascending: true, nullsFirst: false }),
    canTasks ? supabase.from("tasks").select(TASK_SELECT).eq("project_id", id).order("status").order("due_at", { ascending: true, nullsFirst: false }) : Promise.resolve({ data: [] }),
    loadMembers(),
  ]);
  const canEdit = s.permissions.has("projects.update");
  const [companies, contracts] = canEdit ? await Promise.all([loadCompanyOptions(), loadContractOptions()]) : [[], []];
  const company = p.company as unknown as { id: string; legal_name: string; trade_name: string | null };
  const manager = p.manager as unknown as { full_name: string } | null;
  const contract = p.contract as unknown as { id: string; title: string; number: string | null } | null;
  const today = todayIso();
  const list = dels ?? [];
  const done = list.filter((d) => d.status === "entregue" || d.status === "aprovado").length;
  const items = toTaskItems((tasksRes.data ?? []) as unknown as TaskRow[], toLocalInput(new Date().toISOString()), false);
  const openTasks = items.filter((t) => t.status === "pendente" || t.status === "em_andamento");

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      {sp.novo && <Alert type="success">Projeto criado. Agora cadastre as entregas e as tarefas.</Alert>}
      {sp.erro === "excluir" && <Alert type="error">Não foi possível excluir o projeto.</Alert>}
      <div>
        <p className="text-sm"><Link href="/projects" className="text-muted-foreground hover:underline">Projetos</Link></p>
        <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold">{p.name}
          <Badge variant={PROJECT_STATUS_VARIANT[p.status as keyof typeof PROJECT_STATUS_VARIANT]}>{PROJECT_STATUS[p.status as keyof typeof PROJECT_STATUS]}</Badge></h2>
        <p className="text-sm text-muted-foreground">
          <Link className="font-medium text-foreground hover:underline" href={`/companies/${company.id}`}>{companyName(company)}</Link>
          {manager && <> · responsável {manager.full_name}</>}
          {contract && <> · contrato <Link className="hover:underline" href={`/contracts/${contract.id}`}>{contract.number ?? contract.title}</Link></>}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardHeader><CardDescription>Entregas concluídas</CardDescription><CardTitle className="text-2xl">{done} de {list.length}</CardTitle>
          <Progress className="mt-2" value={list.length ? (done / list.length) * 100 : 0} label="Progresso das entregas" /></CardHeader></Card>
        <Card><CardHeader><CardDescription>Tarefas abertas</CardDescription><CardTitle className="text-2xl">{openTasks.length}{openTasks.some((t) => t.overdue) && <span className="ml-2 text-sm font-medium text-destructive">{openTasks.filter((t) => t.overdue).length} atrasada(s)</span>}</CardTitle></CardHeader></Card>
        <Card><CardHeader><CardDescription>Prazo</CardDescription><CardTitle className="text-2xl">{p.due_date ? formatDate(p.due_date) : "—"}</CardTitle>
          {p.start_date && <p className="text-xs text-muted-foreground">Início {formatDate(p.start_date)}</p>}</CardHeader></Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
          <div><CardTitle>Entregas</CardTitle><CardDescription>Peças, campanhas e materiais deste projeto.</CardDescription></div>
          {s.permissions.has("deliverables.create") && <Button size="sm" variant="outline" asChild><Link href={`/deliverables/new?project=${p.id}`}><Plus aria-hidden />Entrega</Link></Button>}
        </CardHeader>
        <CardContent className="p-0 sm:p-2">
          {!list.length ? <EmptyState icon={PackageCheck} title="Nenhuma entrega" description="Cadastre o que será entregue ao cliente neste projeto." /> : (
            <Table className="min-w-[560px]">
              <THead><TR><TH>Entrega</TH><TH>Responsável</TH><TH>Prazo</TH><TH>Etapa</TH></TR></THead>
              <TBody>
                {list.map((d) => {
                  const late = d.due_date && d.due_date < today && !["entregue", "aprovado"].includes(d.status);
                  return (
                    <TR key={d.id}>
                      <TD><Link href={`/deliverables/${d.id}`} className="font-semibold hover:text-primary hover:underline">{d.title}</Link>{d.type && <p className="text-xs text-muted-foreground">{d.type}</p>}</TD>
                      <TD>{(d.assignee as unknown as { full_name: string } | null)?.full_name ?? "—"}</TD>
                      <TD className={late ? "font-semibold text-destructive" : undefined}>{d.due_date ? formatDate(d.due_date) : "—"}</TD>
                      <TD><Badge variant={DELIVERABLE_STATUS_VARIANT[d.status as keyof typeof DELIVERABLE_STATUS_VARIANT]}>{DELIVERABLE_STATUS[d.status as keyof typeof DELIVERABLE_STATUS]}</Badge></TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {canTasks && (
        <Card>
          <CardHeader><CardTitle>Tarefas</CardTitle><CardDescription>Checklist do projeto. Cada tarefa aparece também na lista de quem é responsável.</CardDescription></CardHeader>
          <CardContent className="grid gap-3">
            {s.permissions.has("tasks.create") && <TaskQuickForm members={members} me={s.profile.id} canAssign={s.permissions.has("tasks.read_all")} projectId={p.id} returnTo={`/projects/${p.id}`} />}
            <TaskList tasks={items} canUpdate={s.permissions.has("tasks.update")} empty="Nenhuma tarefa neste projeto." />
          </CardContent>
        </Card>
      )}

      {p.description && !canEdit && <Card><CardHeader><CardTitle>Escopo</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm">{p.description}</p></CardContent></Card>}
      {canEdit && (
        <Card>
          <CardHeader><CardTitle>Editar projeto</CardTitle></CardHeader>
          <CardContent>
            <ProjectForm companies={companies} contracts={contracts} members={members}
              project={{ id: p.id, name: p.name, company_id: p.company_id, contract_id: p.contract_id, manager_id: p.manager_id, status: p.status, start_date: p.start_date, due_date: p.due_date, description: p.description }} />
          </CardContent>
        </Card>
      )}
      {s.permissions.has("projects.delete") && (
        <form action={deleteProject}><input type="hidden" name="id" value={p.id} />
          <ConfirmSubmit ariaLabel="Excluir projeto" title="Excluir projeto?" description="As tarefas do projeto serão apagadas. As entregas continuam no cliente, sem projeto.">Excluir projeto</ConfirmSubmit>
        </form>
      )}
    </div>
  );
}
