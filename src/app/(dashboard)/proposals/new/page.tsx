import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { addDaysIso } from "@/lib/formatting";
import { loadCompanyOptions } from "@/modules/commercial/queries";
import { ProposalForm } from "../proposal-form";

export const metadata = { title: "Nova proposta" };

export default async function NewProposalPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePermission("proposals.create");
  const sp = await searchParams;
  const supabase = await createClient();
  const [companies, { data: opps }] = await Promise.all([
    loadCompanyOptions(),
    supabase.from("opportunities").select("id, title, company_id").eq("status", "aberta").order("title").limit(1000),
  ]);
  const presetOpp = opps?.find((o) => o.id === sp.opportunity);
  const valid = addDaysIso(15);
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div>
        <p className="text-sm"><Link href="/proposals" className="text-muted-foreground hover:underline">Propostas</Link></p>
        <h2 className="mt-1 text-xl font-semibold">Nova proposta</h2>
        <p className="text-sm text-muted-foreground">Primeiro os dados gerais; na tela seguinte você adiciona os serviços (fee mensal e/ou projeto).</p>
      </div>
      {!companies.length ? (
        <Alert type="info" title="Cadastre a empresa primeiro"><Link className="font-semibold underline" href="/companies/new">Cadastrar empresa</Link></Alert>
      ) : (
        <Card><CardContent className="pt-6">
          <ProposalForm companies={companies} opportunities={opps ?? []} preset={{ company: sp.company ?? presetOpp?.company_id ?? undefined, opportunity: sp.opportunity, title: presetOpp ? `Proposta — ${presetOpp.title}` : undefined, validUntil: valid }} />
        </CardContent></Card>
      )}
    </div>
  );
}
