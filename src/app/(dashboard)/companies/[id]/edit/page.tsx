import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { loadMembers } from "@/modules/commercial/queries";
import { CompanyForm } from "../../company-form";

export const metadata = { title: "Editar empresa" };

export default async function EditCompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requirePermission("companies.update");
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: company }, members] = await Promise.all([supabase.from("companies").select("*").eq("id", id).maybeSingle(), loadMembers()]);
  if (!company) notFound();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={`Editar ${company.trade_name || company.legal_name}`} />
      <CompanyForm company={company} members={members} currentUserId={s.user.id} />
    </div>
  );
}
