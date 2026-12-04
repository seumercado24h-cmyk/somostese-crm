import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/services/session";
import { loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";
import { loadProjectOptions } from "@/modules/operations/queries";
import { BriefingForm } from "../briefing-form";

export const metadata = { title: "Novo briefing" };

export default async function NewBriefingPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("briefings.create");
  const sp = await searchParams;
  const [companies, projects, members] = await Promise.all([loadCompanyOptions(), loadProjectOptions(), loadMembers()]);
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div>
        <p className="text-sm"><Link href="/briefings" className="text-muted-foreground hover:underline">Briefings</Link></p>
        <h2 className="mt-1 text-xl font-semibold">Novo briefing</h2>
        <p className="text-sm text-muted-foreground">Pode salvar como rascunho e completar depois. Para enviar ou aprovar, o objetivo precisa estar definido.</p>
      </div>
      <Card><CardContent className="pt-6"><BriefingForm companies={companies} projects={projects} members={members} preset={{ company: sp.company, project: sp.project, owner: s.profile.id }} /></CardContent></Card>
    </div>
  );
}
