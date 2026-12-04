import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { todayIso } from "@/lib/formatting";
import { loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";
import { SaleForm } from "../sale-form";

export const metadata = { title: "Registrar venda" };

export default async function NewSalePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("sales.create");
  const sp = await searchParams;
  const supabase = await createClient();
  const [companies, members, { data: opps }, { data: props }] = await Promise.all([
    loadCompanyOptions(), loadMembers(),
    supabase.from("opportunities").select("id, title, company_id, amount, recurring_amount").eq("status", "aberta").order("title").limit(1000),
    s.permissions.has("proposals.read")
      ? supabase.from("proposals").select("id, number, title, company_id, opportunity_id, one_time_amount, monthly_amount, contract_months").in("status", ["rascunho", "enviada"]).order("created_at", { ascending: false }).limit(1000)
      : Promise.resolve({ data: [] }),
  ]);
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div>
        <p className="text-sm"><Link href="/sales" className="text-muted-foreground hover:underline">Vendas</Link></p>
        <h2 className="mt-1 text-xl font-semibold">Registrar venda</h2>
        <p className="text-sm text-muted-foreground">Use quando o cliente fechar. O CRM marca a negociação como ganha, a proposta como aceita, transforma a empresa em cliente e cria o contrato do fee mensal.</p>
      </div>
      <Card><CardContent className="pt-6">
        <SaleForm companies={companies} members={members} currentUserId={s.user.id} today={todayIso()}
          opportunities={(opps ?? []).map((o) => ({ ...o, amount: Number(o.amount), recurring_amount: Number(o.recurring_amount) }))}
          proposals={(props ?? []).map((p) => ({ ...p, one_time_amount: Number(p.one_time_amount), monthly_amount: Number(p.monthly_amount) }))}
          preset={{ company: sp.company, opportunity: sp.opportunity, proposal: sp.proposal }} />
      </CardContent></Card>
    </div>
  );
}
