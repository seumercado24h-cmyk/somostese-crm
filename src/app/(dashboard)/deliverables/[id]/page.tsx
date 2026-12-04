import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, RotateCcw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { TaskList } from "@/components/operations/task-list";
import { TaskQuickForm } from "@/components/operations/task-quick-form";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { APPROVAL_STATUS, DELIVERABLE_STATUS, DELIVERABLE_STATUS_VARIANT } from "@/lib/validation/operations";
import { formatDate, formatDateTime } from "@/lib/formatting";
import { companyName, loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";
import { TASK_SELECT, loadProjectOptions, toLocalInput, toTaskItems, type TaskRow } from "@/modules/operations/queries";
import { deleteDeliverable } from "@/modules/operations/deliverables";
import { DeliverableForm } from "../deliverable-form";
import { ApprovalForm } from "./approval-form";

export const metadata = { title: "Entrega" };

export default async function DeliverablePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("deliverables.read");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: d } = await supabase.from("deliverables")
    .select("*, company:companies(id, legal_name, trade_name), project:projects(id, name), assignee:profiles!deliverables_assignee_id_fkey(full_name)")
    .eq("id", id).maybeSingle();
  if (!d) notFound();
  const canEdit = s.permissions.has("deliverables.update");
  const canTasks = s.permissions.has("tasks.read");
  const [{ data: approvals }, { data: contacts }, tasksRes, members] = await Promise.all([
    supabase.from("approvals").select("id, status, comments, decided_at, created_at, contact:contacts(full_name), creator:profiles!approvals_created_by_fkey(full_name)").eq("deliverable_id", id).order("created_at", { ascending: false }),
    supabase.from("contacts").select("id, full_name").eq("company_id", d.company_id).order("full_name"),
    canTasks ? supabase.from("tasks").select(TASK_SELECT).eq("deliverable_id", id).order("status").order("due_at", { ascending: true, nullsFirst: false }) : Promise.resolve({ data: [] }),
    loadMembers(),
  ]);
  const [companies, projects] = canEdit ? await Promise.all([loadCompanyOptions(), loadProjectOptions(false)]) : [[], []];
  const company = d.company as unknown as { id: string; legal_name: string; trade_name: string | null };
  const project = d.project as unknown as { id: string; name: string } | null;
  const assignee = d.assignee as unknown as { full_name: string } | null;
  const items = toTaskItems((tasksRes.data ?? []) as unknown as TaskRow[], toLocalInput(new Date().toISOString()), false);

  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      {sp.novo && <Alert type="success">Entrega criada.</Alert>}
      <div>
        <p className="text-sm"><Link href="/deliverables" className="text-muted-foreground hover:underline">Entregas</Link></p>
        <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold">{d.title}
          <Badge variant={DELIVERABLE_STATUS_VARIANT[d.status as keyof typeof DELIVERABLE_STATUS_VARIANT]}>{DELIVERABLE_STATUS[d.status as keyof typeof DELIVERABLE_STATUS]}</Badge></h2>
        <p className="text-sm text-muted-foreground">
          <Link className="font-medium text-foreground hover:underline" href={`/companies/${company.id}`}>{companyName(company)}</Link>
          {project && <> · <Link className="hover:underline" href={`/projects/${project.id}`}>{project.name}</Link></>}
          {d.type && <> · {d.type}</>}
          {assignee && <> · {assignee.full_name}</>}
          {d.due_date && <> · prazo {formatDate(d.due_date)}</>}
          {d.delivered_at && <> · entregue em {formatDateTime(d.delivered_at)}</>}
        </p>
        <div className="mt-2 flex flex-wrap gap-3 text-sm">
          {d.link_url && <a href={d.link_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-link hover:underline">Abrir arquivo<ExternalLink className="size-3.5" aria-hidden /></a>}
          {d.revision_count > 0 && <span className="inline-flex items-center gap-1 text-muted-foreground"><RotateCcw className="size-3.5" aria-hidden />{d.revision_count} rodada(s) de ajuste</span>}
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>Aprovação do cliente</CardTitle><CardDescription>Registre cada envio e retorno. A etapa da entrega muda sozinha: aprovada vai para Aprovado, ajustes voltam para Ajustes.</CardDescription></CardHeader>
        <CardContent className="grid gap-4">
          {canEdit && d.status !== "entregue" && <ApprovalForm deliverableId={d.id} contacts={(contacts ?? []).map((c) => ({ id: c.id, name: c.full_name }))} />}
          {!approvals?.length ? <p className="text-sm text-muted-foreground">Nenhum retorno registrado ainda.</p> : (
            <ol className="grid gap-3 border-l-2 border-border pl-4">
              {approvals.map((a) => (
                <li key={a.id} className="text-sm">
                  <p className="flex flex-wrap items-center gap-2">
                    <Badge variant={a.status === "aprovado" ? "success" : a.status === "reprovado" ? "destructive" : "warning"}>{APPROVAL_STATUS[a.status as keyof typeof APPROVAL_STATUS]}</Badge>
                    <span className="text-muted-foreground">{formatDateTime(a.decided_at ?? a.created_at)}</span>
                    {(a.contact as unknown as { full_name: string } | null) && <span>· {(a.contact as unknown as { full_name: string }).full_name}</span>}
                    {(a.creator as unknown as { full_name: string } | null) && <span className="text-muted-foreground">· registrado por {(a.creator as unknown as { full_name: string }).full_name}</span>}
                  </p>
                  {a.comments && <p className="mt-1 whitespace-pre-wrap">{a.comments}</p>}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      {canTasks && (
        <Card>
          <CardHeader><CardTitle>Tarefas da entrega</CardTitle></CardHeader>
          <CardContent className="grid gap-3">
            {s.permissions.has("tasks.create") && <TaskQuickForm members={members} me={s.profile.id} canAssign={s.permissions.has("tasks.read_all")} deliverableId={d.id} projectId={project?.id} companyId={company.id} returnTo={`/deliverables/${d.id}`} />}
            <TaskList tasks={items} canUpdate={s.permissions.has("tasks.update")} empty="Nenhuma tarefa nesta entrega." />
          </CardContent>
        </Card>
      )}

      {d.description && !canEdit && <Card><CardHeader><CardTitle>Detalhes</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm">{d.description}</p></CardContent></Card>}
      {canEdit && (
        <Card>
          <CardHeader><CardTitle>Editar entrega</CardTitle></CardHeader>
          <CardContent>
            <DeliverableForm companies={companies} projects={projects} members={members}
              deliverable={{ id: d.id, title: d.title, company_id: d.company_id, project_id: d.project_id, type: d.type, status: d.status, assignee_id: d.assignee_id, due_date: d.due_date, link_url: d.link_url, description: d.description }} />
          </CardContent>
        </Card>
      )}
      {s.permissions.has("deliverables.delete") && (
        <form action={deleteDeliverable}><input type="hidden" name="id" value={d.id} />
          <ConfirmSubmit ariaLabel="Excluir entrega" title="Excluir entrega?" description="A entrega, os retornos do cliente e as tarefas dela serão apagados.">Excluir entrega</ConfirmSubmit>
        </form>
      )}
    </div>
  );
}
