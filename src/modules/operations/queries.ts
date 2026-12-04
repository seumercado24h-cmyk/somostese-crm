import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export const loadProjectOptions = cache(async (onlyOpen = true) => {
  const supabase = await createClient();
  let q = supabase.from("projects").select("id, name, company_id").order("name").limit(2000);
  if (onlyOpen) q = q.in("status", ["planejamento", "em_andamento", "pausado"]);
  const { data } = await q;
  return (data ?? []).map((p) => ({ id: p.id, name: p.name, company_id: p.company_id }));
});

export const loadContractOptions = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("contracts").select("id, title, number, company_id").in("status", ["ativo", "rascunho", "suspenso"]).order("title").limit(2000);
  return (data ?? []).map((k) => ({ id: k.id, name: k.number ? `${k.number} · ${k.title}` : k.title, company_id: k.company_id }));
});

export type TaskRow = {
  id: string; title: string; status: string; priority: string; due_at: string | null; is_shared: boolean;
  assignee: { full_name: string } | null; company: { id: string; legal_name: string; trade_name: string | null } | null;
  project: { id: string; name: string } | null;
};
export const TASK_SELECT = "id, title, status, priority, due_at, is_shared, assignee:profiles!tasks_assignee_id_fkey(full_name), company:companies(id, legal_name, trade_name), project:projects(id, name)";

const localFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** "AAAA-MM-DDTHH:MM" no fuso da operação (para datetime-local e comparações). */
export function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const p = Object.fromEntries(localFmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Converte linhas do banco em itens da lista; prazo só com data quando a hora é o padrão (18h). */
export function toTaskItems(rows: TaskRow[], nowLocal: string, withContext = true) {
  return rows.map((t) => {
    const local = toLocalInput(t.due_at);
    const [d, h] = local.split("T");
    const dueLabel = local ? `${d!.split("-").reverse().join("/")}${h && h !== "18:00" ? ` ${h}` : ""}` : null;
    const open = t.status === "pendente" || t.status === "em_andamento";
    const context = !withContext ? null
      : t.project ? { label: t.project.name, href: `/projects/${t.project.id}` }
      : t.company ? { label: t.company.trade_name || t.company.legal_name, href: `/companies/${t.company.id}` } : null;
    return {
      id: t.id, title: t.title, status: t.status, priority: t.priority, dueAt: t.due_at, dueLabel,
      overdue: open && !!local && local < nowLocal, assignee: t.assignee?.full_name ?? null, shared: t.is_shared, context,
    };
  });
}
