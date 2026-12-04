import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/services/session";
import { loadMembers, loadServiceOptions } from "@/modules/commercial/queries";
import { LeadForm } from "../lead-form";

export const metadata = { title: "Novo lead" };

export default async function NewLeadPage() {
  const s = await requirePermission("leads.create");
  const [members, services] = await Promise.all([loadMembers(), loadServiceOptions()]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Novo lead" description="Quem pediu orçamento ou demonstrou interesse. Basta o nome e um meio de contato." />
      <Card><CardContent className="pt-6"><LeadForm members={members} services={services.map((x) => ({ id: x.id, name: x.name }))} currentUserId={s.user.id} /></CardContent></Card>
    </div>
  );
}
