import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/services/session";
import { loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";
import { loadContactsWithCompany } from "@/modules/operations/queries";
import { AppointmentForm } from "../appointment-form";

export const metadata = { title: "Agendar" };

export default async function NewAppointmentPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("agenda.create");
  const sp = await searchParams;
  const day = sp.dia && /^\d{4}-\d{2}-\d{2}$/.test(sp.dia) ? sp.dia : undefined;
  const [companies, contacts, members] = await Promise.all([loadCompanyOptions(), loadContactsWithCompany(), loadMembers()]);
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div>
        <p className="text-sm"><Link href={day ? `/agenda?dia=${day}` : "/agenda"} className="text-muted-foreground hover:underline">Agenda</Link></p>
        <h2 className="mt-1 text-xl font-semibold">Agendar compromisso</h2>
      </div>
      <Card><CardContent className="pt-6"><AppointmentForm companies={companies} contacts={contacts} members={members} canAssign={s.permissions.has("agenda.read_all")} preset={{ start: day ? `${day}T09:00` : undefined, owner: s.profile.id, company: sp.company }} /></CardContent></Card>
    </div>
  );
}
