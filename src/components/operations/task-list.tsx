"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarClock, Users } from "lucide-react";
import { setTaskStatus } from "@/modules/operations/tasks";
import { TASK_PRIORITY, TASK_PRIORITY_VARIANT } from "@/lib/validation/operations";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type TaskItem = {
  id: string; title: string; status: string; priority: string; dueAt: string | null; dueLabel: string | null; overdue: boolean;
  assignee: string | null; shared: boolean; context: { label: string; href: string } | null;
};

/** Lista de tarefas com conclusão em um clique (otimista, desfaz se o servidor recusar). */
export function TaskList({ tasks: initial, canUpdate, empty }: { tasks: TaskItem[]; canUpdate: boolean; empty?: string }) {
  const router = useRouter();
  const [tasks, setTasks] = useState(initial);
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) { setSeen(initial); setTasks(initial); }
  const [, start] = useTransition();

  function toggle(t: TaskItem) {
    const next = t.status === "concluida" ? "pendente" : "concluida";
    const before = tasks;
    setTasks((ts) => ts.map((x) => (x.id === t.id ? { ...x, status: next, overdue: next === "concluida" ? false : x.overdue } : x)));
    start(async () => {
      const r = await setTaskStatus(t.id, next);
      if (!r.ok) { setTasks(before); toast.error(r.error ?? "Não foi possível atualizar."); }
      else router.refresh();
    });
  }

  if (!tasks.length) return <p className="px-2 py-6 text-center text-sm text-muted-foreground">{empty ?? "Nenhuma tarefa."}</p>;
  return (
    <ul className="divide-y divide-border">
      {tasks.map((t) => {
        const done = t.status === "concluida";
        return (
          <li key={t.id} className="flex items-start gap-3 px-2 py-3">
            <input type="checkbox" checked={done} disabled={!canUpdate || t.status === "cancelada"} onChange={() => toggle(t)}
              aria-label={done ? `Reabrir ${t.title}` : `Concluir ${t.title}`} className="mt-0.5 size-5 shrink-0 cursor-pointer accent-[var(--brand-orange)]" />
            <div className="min-w-0 flex-1">
              <Link href={`/tasks/${t.id}`} className={cn("text-sm font-medium hover:underline", done && "text-muted-foreground line-through")}>{t.title}</Link>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                {t.dueLabel && (
                  <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5", t.overdue && !done ? "bg-destructive text-destructive-foreground" : "bg-muted text-foreground")}>
                    <CalendarClock className="size-3" aria-hidden />{t.overdue && !done ? "Atrasada · " : ""}{t.dueLabel}
                  </span>
                )}
                {t.priority !== "media" && <Badge variant={TASK_PRIORITY_VARIANT[t.priority as keyof typeof TASK_PRIORITY_VARIANT]}>{TASK_PRIORITY[t.priority as keyof typeof TASK_PRIORITY]}</Badge>}
                {t.status === "em_andamento" && <Badge variant="brand">Em andamento</Badge>}
                {t.status === "cancelada" && <Badge variant="outline">Cancelada</Badge>}
                {t.context && <Link href={t.context.href} className="hover:underline">{t.context.label}</Link>}
                {t.assignee && <span>· {t.assignee}</span>}
                {t.shared && <span className="inline-flex items-center gap-1" title="Visível para a equipe"><Users className="size-3" aria-hidden />equipe</span>}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
