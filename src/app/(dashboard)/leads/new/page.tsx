import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/services/session";
import { loadMembers, loadServiceOptions } from "@/modules/commercial/queries";
import { LeadForm } from "../lead-form";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Novo lead" };

export default async function NewLeadPage() {
  const s = await requirePermission("leads.create");
  const supabase = await createClient();
  const [members, services, { data: rule }] = await Promise.all([
    loadMembers(), loadServiceOptions(),
    supabase.from("automation_rules").select("is_active").eq("rule_key", "lead_distribuir").maybeSingle(),
  ]);
  // Rodízio só para quem vê todos os leads: o vendedor que cadastra continua dono do próprio lead.
  const autoDistribute = !!rule?.is_active && s.permissions.has("leads.read_all");
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Novo lead" description="Quem pediu orçamento ou demonstrou interesse. Basta o nome e um meio de contato." />
      <Card><CardContent className="pt-6"><LeadForm members={members} services={services.map((x) => ({ id: x.id, name: x.name }))} currentUserId={s.user.id} autoDistribute={autoDistribute} /></CardContent></Card>
    </div>
  );
}
