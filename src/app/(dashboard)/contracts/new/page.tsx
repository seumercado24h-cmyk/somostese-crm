import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/services/session";
import { loadCompanyOptions } from "@/modules/commercial/queries";
import { ContractForm } from "../contract-form";

export const metadata = { title: "Novo contrato" };

export default async function NewContractPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePermission("contracts.create");
  const sp = await searchParams;
  const companies = await loadCompanyOptions();
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div>
        <p className="text-sm"><Link href="/contracts" className="text-muted-foreground hover:underline">Contratos</Link></p>
        <h2 className="mt-1 text-xl font-semibold">Novo contrato</h2>
        <p className="text-sm text-muted-foreground">Para contratos antigos ou fechados fora do CRM. Vendas novas criam o contrato sozinhas.</p>
      </div>
      <Card><CardContent className="pt-6"><ContractForm companies={companies} presetCompany={sp.company} /></CardContent></Card>
    </div>
  );
}
