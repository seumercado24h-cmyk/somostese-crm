import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/services/session";
import { loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";
import { loadContactsWithCompany } from "@/modules/operations/queries";
import { ConversationForm } from "../conversation-form";

export const metadata = { title: "Novo atendimento" };

export default async function NewConversationPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("service.create");
  const sp = await searchParams;
  const [companies, contacts, members] = await Promise.all([loadCompanyOptions(), loadContactsWithCompany(), loadMembers()]);
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div>
        <p className="text-sm"><Link href="/service" className="text-muted-foreground hover:underline">Atendimento</Link></p>
        <h2 className="mt-1 text-xl font-semibold">Novo atendimento</h2>
        <p className="text-sm text-muted-foreground">Enquanto o WhatsApp oficial não está conectado, registre aqui as conversas importantes para manter o histórico do cliente.</p>
      </div>
      <Card><CardContent className="pt-6"><ConversationForm companies={companies} contacts={contacts} members={members} canAssign={s.permissions.has("service.read_all")} me={s.profile.id} preset={{ company: sp.company }} /></CardContent></Card>
    </div>
  );
}
