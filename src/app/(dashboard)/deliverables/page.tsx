import Link from "next/link";
import { PackageCheck, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { ListFilters, str } from "@/components/data/list-filters";
import { DeliverableBoard, type BoardDeliverable } from "@/components/operations/deliverable-board";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { addDaysIso, todayIso } from "@/lib/formatting";
import { DELIVERABLE_TYPES } from "@/lib/validation/operations";
import { companyName, ilikeTerm, loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";

export const metadata = { title: "Entregas" };

export default async function DeliverablesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("deliverables.read");
  const sp = await searchParams;
  const q = str(sp.q);
  const company = str(sp.company);
  const assignee = str(sp.assignee);
  const type = str(sp.type);
  const supabase = await createClient();
  // Entregues somem do quadro depois de 30 dias para ele não crescer sem fim.
  const cutoff = new Date(`${addDaysIso(-30)}T00:00:00-03:00`).toISOString();
  let query = supabase
    .from("deliverables")
    .select("id, title, status, type, due_date, revision_count, company:companies(legal_name, trade_name), project:projects(name), assignee:profiles!deliverables_assignee_id_fkey(full_name)")
    .or(`status.neq.entregue,delivered_at.gte.${cutoff}`)
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(500);
  if (company) query = query.eq("company_id", company);
  if (assignee) query = query.eq("assignee_id", assignee);
  if (type) query = query.eq("type", type);
  if (q) query = query.ilike("title", ilikeTerm(q));
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const [companies, members] = await Promise.all([loadCompanyOptions(), loadMembers()]);
  const items: BoardDeliverable[] = (data ?? []).map((d) => ({
    id: d.id, title: d.title, status: d.status, type: d.type, dueDate: d.due_date, revisions: d.revision_count,
    companyName: companyName(d.company as unknown as { legal_name: string; trade_name: string | null }),
    projectName: (d.project as unknown as { name: string } | null)?.name ?? null,
    assignee: (d.assignee as unknown as { full_name: string } | null)?.full_name ?? null,
  }));

  return (
    <div className="mx-auto max-w-[100rem]">
      <PageHeader title="Entregas" description="Quadro de produção: arraste cada peça pelas etapas até a entrega. Retornos do cliente ficam registrados na própria entrega."
        actions={s.permissions.has("deliverables.create") ? <Button asChild><Link href="/deliverables/new"><Plus aria-hidden />Nova entrega</Link></Button> : undefined} />
      {sp.excluida && <Alert type="success">Entrega excluída.</Alert>}
      <ListFilters action="/deliverables" q={q} placeholder="Buscar entrega" clearHref="/deliverables"
        selects={[
          { name: "company", label: "Cliente", value: company, options: companies.map((c) => ({ value: c.id, label: c.name })) },
          { name: "assignee", label: "Responsável", value: assignee, options: members.map((m) => ({ value: m.id, label: m.name })) },
          { name: "type", label: "Tipo", value: type, options: DELIVERABLE_TYPES.map((t) => ({ value: t, label: t })) },
        ]} />
      {!items.length ? (
        <Card><CardContent><EmptyState icon={PackageCheck} title="Nenhuma entrega" description="Cadastre as peças e materiais que a equipe vai produzir para os clientes." /></CardContent></Card>
      ) : <DeliverableBoard items={items} today={todayIso()} canMove={s.permissions.has("deliverables.update")} />}
    </div>
  );
}
