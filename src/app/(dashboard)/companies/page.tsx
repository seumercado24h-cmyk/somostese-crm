import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { requirePermission } from "@/lib/services/session";
import { CompaniesList } from "./companies-list";

export const metadata = { title: "Empresas" };

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("companies.read");
  const sp = await searchParams;
  const canCreate = s.permissions.has("companies.create");
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Empresas"
        description="Prospects, clientes e ex-clientes. Abra uma empresa para ver contatos, negociações, propostas, vendas e histórico."
        actions={canCreate ? <Button asChild><Link href="/companies/new"><Plus aria-hidden />Nova empresa</Link></Button> : undefined}
      />
      {sp.excluida && <div className="mb-4"><Alert type="success">Empresa excluída.</Alert></div>}
      <CompaniesList base="/companies" searchParams={sp} canCreate={canCreate} />
    </div>
  );
}
