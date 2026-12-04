import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_TYPES } from "@/lib/validation/operations";
import { loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";
import { fmtLocal, loadContactsWithCompany, toLocalInput } from "@/modules/operations/queries";
import { deleteAppointment } from "@/modules/operations/agenda";
import { AppointmentForm } from "../appointment-form";

export const metadata = { title: "Compromisso" };

export default async function AppointmentPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requirePermission("agenda.read");
  const { id } = await params;
  const supabase = await createClient();
  const { data: a } = await supabase.from("appointments").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();
  const canEdit = s.permissions.has("agenda.update");
  const [companies, contacts, members] = canEdit ? await Promise.all([loadCompanyOptions(), loadContactsWithCompany(), loadMembers()]) : [[], [], []];
  const day = toLocalInput(a.starts_at).slice(0, 10);
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div>
        <p className="text-sm"><Link href={`/agenda?dia=${day}`} className="text-muted-foreground hover:underline">Agenda</Link></p>
        <h2 className="mt-1 text-xl font-semibold">{a.title}</h2>
        <p className="text-sm text-muted-foreground">{APPOINTMENT_TYPES[a.type as keyof typeof APPOINTMENT_TYPES]} · {fmtLocal(a.starts_at)}{a.location ? ` · ${a.location}` : ""}</p>
      </div>
      <Card><CardContent className="pt-6">
        {canEdit ? (
          <AppointmentForm companies={companies} contacts={contacts} members={members} canAssign={s.permissions.has("agenda.read_all")}
            appointment={{ id: a.id, title: a.title, type: a.type, starts_local: toLocalInput(a.starts_at), ends_local: toLocalInput(a.ends_at), location: a.location, owner_id: a.owner_id, company_id: a.company_id, contact_id: a.contact_id, description: a.description }} />
        ) : <p className="whitespace-pre-wrap text-sm">{a.description ?? "Sem pauta."}</p>}
      </CardContent></Card>
      {s.permissions.has("agenda.delete") && (
        <form action={deleteAppointment}><input type="hidden" name="id" value={a.id} />
          <ConfirmSubmit ariaLabel="Excluir compromisso" title="Excluir compromisso?" description="O compromisso sai da agenda.">Excluir compromisso</ConfirmSubmit>
        </form>
      )}
    </div>
  );
}
