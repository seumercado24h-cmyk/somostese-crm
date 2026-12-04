import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/services/session";
import { loadCompanyOptions } from "@/modules/commercial/queries";
import { loadProjectOptions } from "@/modules/operations/queries";
import { CampaignForm } from "../campaign-form";

export const metadata = { title: "Nova campanha" };

export default async function NewCampaignPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePermission("campaigns.create");
  const sp = await searchParams;
  const [companies, projects] = await Promise.all([loadCompanyOptions(), loadProjectOptions()]);
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div>
        <p className="text-sm"><Link href="/campaigns" className="text-muted-foreground hover:underline">Campanhas</Link></p>
        <h2 className="mt-1 text-xl font-semibold">Nova campanha</h2>
      </div>
      <Card><CardContent className="pt-6"><CampaignForm companies={companies} projects={projects} preset={{ company: sp.company, project: sp.project }} /></CardContent></Card>
    </div>
  );
}
