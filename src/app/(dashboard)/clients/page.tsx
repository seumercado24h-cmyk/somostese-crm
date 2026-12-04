import { PageHeader } from "@/components/layout/page-header";
import { requirePermission } from "@/lib/services/session";
import { CompaniesList } from "../companies/companies-list";

export const metadata = { title: "Clientes" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("companies.read");
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Clientes" description="Empresas com status Cliente e o fee mensal ativo de cada uma." />
      <CompaniesList base="/clients" searchParams={await searchParams} onlyClients canCreate={s.permissions.has("companies.create")} />
    </div>
  );
}
