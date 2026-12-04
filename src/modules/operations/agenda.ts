"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { appointmentSchema } from "@/lib/validation/operations";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "@/modules/commercial/shared";
import { toLocalInput } from "@/modules/operations/queries";

export async function saveAppointment(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "agenda.update" : "agenda.create");
  if (!g.ok) return g.state;
  const parsed = appointmentSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const supabase = await createClient();
  if (d.contactId && d.companyId) {
    const { data: c } = await supabase.from("contacts").select("company_id").eq("id", d.contactId).maybeSingle();
    if (c?.company_id !== d.companyId) return { fieldErrors: { contactId: "Contato de outra empresa" }, values: formValues(fd) };
  }
  const readAll = g.session.permissions.has("agenda.read_all");
  const row: Record<string, unknown> = {
    title: d.title, type: d.type, starts_at: d.startsAt, ends_at: d.endsAt, location: d.location, company_id: d.companyId,
    contact_id: d.contactId, description: d.description, owner_id: readAll ? d.ownerId ?? g.session.profile.id : g.session.profile.id,
  };
  const day = toLocalInput(d.startsAt).slice(0, 10);
  if (id) {
    if (!readAll) delete row.owner_id;
    const { error } = await supabase.from("appointments").update(row).eq("id", id);
    if (error) return { error: dbErrorMessage(error, "Não foi possível salvar o compromisso."), values: formValues(fd) };
    revalidatePath("/agenda");
    revalidatePath("/dashboard");
    redirect(`/agenda?dia=${day}&salvo=1`);
  }
  const { error } = await supabase.from("appointments").insert(row);
  if (error) return { error: dbErrorMessage(error, "Não foi possível criar o compromisso."), values: formValues(fd) };
  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  redirect(`/agenda?dia=${day}&criado=1`);
}

export async function deleteAppointment(fd: FormData): Promise<void> {
  const g = await guard("agenda.delete");
  if (!g.ok) return;
  const id = String(fd.get("id") ?? "");
  const supabase = await createClient();
  await supabase.from("appointments").delete().eq("id", id);
  revalidatePath("/agenda");
  redirect("/agenda?excluido=1");
}
