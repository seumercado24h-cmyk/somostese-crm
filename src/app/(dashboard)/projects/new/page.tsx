import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/services/session";
import { loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";
import { loadContractOptions } from "@/modules/operations/queries";
import { ProjectForm } from "../project-form";

export const metadata = { title: "Novo projeto" };

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("projects.create");
  const sp = await searchParams;
  const [companies, contracts, members] = await Promise.all([loadCompanyOptions(), loadContractOptions(), loadMembers()]);
  const presetCompany = sp.company ?? (sp.contract ? contracts.find((k) => k.id === sp.contract)?.company_id : undefined);
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div>
        <p className="text-sm"><Link href="/projects" className="text-muted-foreground hover:underline">Projetos</Link></p>
        <h2 className="mt-1 text-xl font-semibold">Novo projeto</h2>
      </div>
      <Card><CardContent className="pt-6"><ProjectForm companies={companies} contracts={contracts} members={members} preset={{ company: presetCompany, contract: sp.contract, manager: s.profile.id }} /></CardContent></Card>
    </div>
  );
}
