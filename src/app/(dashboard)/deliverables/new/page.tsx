import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/services/session";
import { loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";
import { loadProjectOptions } from "@/modules/operations/queries";
import { DeliverableForm } from "../deliverable-form";

export const metadata = { title: "Nova entrega" };

export default async function NewDeliverablePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePermission("deliverables.create");
  const sp = await searchParams;
  const [companies, projects, members] = await Promise.all([loadCompanyOptions(), loadProjectOptions(), loadMembers()]);
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div>
        <p className="text-sm"><Link href={sp.project ? `/projects/${sp.project}` : "/deliverables"} className="text-muted-foreground hover:underline">{sp.project ? "Voltar ao projeto" : "Entregas"}</Link></p>
        <h2 className="mt-1 text-xl font-semibold">Nova entrega</h2>
      </div>
      <Card><CardContent className="pt-6"><DeliverableForm companies={companies} projects={projects} members={members} preset={{ company: sp.company, project: sp.project }} /></CardContent></Card>
    </div>
  );
}
