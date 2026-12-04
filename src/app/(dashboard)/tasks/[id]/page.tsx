import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/formatting";
import { loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";
import { loadProjectOptions, toLocalInput } from "@/modules/operations/queries";
import { deleteTask } from "@/modules/operations/tasks";
import { TaskForm } from "../task-form";

export const metadata = { title: "Tarefa" };

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requirePermission("tasks.read");
  const { id } = await params;
  const supabase = await createClient();
  const { data: t } = await supabase.from("tasks").select("*, creator:profiles!tasks_created_by_fkey(full_name), deliverable:deliverables(id, title)").eq("id", id).maybeSingle();
  if (!t) notFound();
  const [members, companies, projects] = await Promise.all([loadMembers(), loadCompanyOptions(), loadProjectOptions(false)]);
  const deliverable = t.deliverable as unknown as { id: string; title: string } | null;
  const creator = t.creator as unknown as { full_name: string } | null;
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div>
        <p className="text-sm"><Link href="/tasks" className="text-muted-foreground hover:underline">Tarefas</Link></p>
        <h2 className="mt-1 text-xl font-semibold">{t.title}</h2>
        <p className="text-sm text-muted-foreground">
          Criada {creator ? `por ${creator.full_name} ` : ""}em {formatDateTime(t.created_at)}
          {t.completed_at && <> · concluída em {formatDateTime(t.completed_at)}</>}
          {deliverable && <> · entrega <Link className="font-medium text-foreground hover:underline" href={`/deliverables/${deliverable.id}`}>{deliverable.title}</Link></>}
        </p>
      </div>
      <Card><CardContent className="pt-6">
        {s.permissions.has("tasks.update") ? (
          <TaskForm canAssign={s.permissions.has("tasks.read_all")} members={members} companies={companies} projects={projects}
            task={{ id: t.id, title: t.title, description: t.description, assignee_id: t.assignee_id, company_id: t.company_id, project_id: t.project_id, deliverable_id: t.deliverable_id, due_local: toLocalInput(t.due_at), priority: t.priority, status: t.status, is_shared: t.is_shared }} />
        ) : <p className="whitespace-pre-wrap text-sm">{t.description ?? "Sem detalhes."}</p>}
      </CardContent></Card>
      {s.permissions.has("tasks.delete") && (
        <form action={deleteTask}><input type="hidden" name="id" value={t.id} />
          <ConfirmSubmit ariaLabel="Excluir tarefa" title="Excluir tarefa?" description="A tarefa será apagada definitivamente.">Excluir tarefa</ConfirmSubmit>
        </form>
      )}
    </div>
  );
}
