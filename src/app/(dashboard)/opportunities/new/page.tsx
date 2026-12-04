import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { requirePermission } from "@/lib/services/session";
import { loadCompanyOptions, loadContactOptions, loadMembers, loadStages } from "@/modules/commercial/queries";
import { OpportunityForm } from "../opportunity-form";

export const metadata = { title: "Nova negociação" };

export default async function NewOpportunityPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("opportunities.create");
  const sp = await searchParams;
  const [companies, contacts, stages, members] = await Promise.all([loadCompanyOptions(), loadContactOptions(), loadStages(), loadMembers()]);
  const open = stages.filter((x) => !x.is_won && !x.is_lost);
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div>
        <p className="text-sm"><Link href="/opportunities" className="text-muted-foreground hover:underline">Funil</Link></p>
        <h2 className="mt-1 text-xl font-semibold">Nova negociação</h2>
      </div>
      {!companies.length ? (
        <Alert type="info" title="Cadastre a empresa primeiro">Toda negociação pertence a uma empresa. <Link className="font-semibold underline" href="/companies/new">Cadastrar empresa</Link></Alert>
      ) : (
        <Card><CardContent className="pt-6"><OpportunityForm companies={companies} contacts={contacts} stages={open} members={members} currentUserId={s.user.id} presetCompany={sp.company} presetStage={open.some((x) => x.id === sp.stage) ? sp.stage : undefined} /></CardContent></Card>
      )}
    </div>
  );
}
