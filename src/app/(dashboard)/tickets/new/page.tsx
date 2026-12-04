import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/services/session";
import { loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";
import { loadContactsWithCompany } from "@/modules/operations/queries";
import { TicketForm } from "../ticket-form";

export const metadata = { title: "Abrir ticket" };

export default async function NewTicketPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("tickets.create");
  const sp = await searchParams;
  const [companies, contacts, members] = await Promise.all([loadCompanyOptions(), loadContactsWithCompany(), loadMembers()]);
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div>
        <p className="text-sm"><Link href="/tickets" className="text-muted-foreground hover:underline">Tickets</Link></p>
        <h2 className="mt-1 text-xl font-semibold">Abrir ticket</h2>
        <p className="text-sm text-muted-foreground">O protocolo é gerado na hora. Prazos padrão: crítica 4 horas, alta 1 dia, média 2 dias, baixa 5 dias.</p>
      </div>
      <Card><CardContent className="pt-6"><TicketForm companies={companies} contacts={contacts} members={members} canAssign={s.permissions.has("tickets.read_all")} preset={{ company: sp.company, assignee: s.profile.id }} /></CardContent></Card>
    </div>
  );
}
