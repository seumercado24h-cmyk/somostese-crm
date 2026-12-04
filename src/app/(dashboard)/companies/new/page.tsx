import { PageHeader } from "@/components/layout/page-header";
import { requirePermission } from "@/lib/services/session";
import { loadMembers } from "@/modules/commercial/queries";
import { CompanyForm } from "../company-form";

export const metadata = { title: "Nova empresa" };

export default async function NewCompanyPage() {
  const s = await requirePermission("companies.create");
  const members = await loadMembers();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Nova empresa" description="Só a razão social (ou nome) é obrigatória. Os demais dados podem ser completados depois." />
      <CompanyForm members={members} currentUserId={s.user.id} />
    </div>
  );
}
