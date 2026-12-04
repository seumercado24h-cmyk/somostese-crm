"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { noteSchema, ticketSchema } from "@/lib/validation/operations";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "@/modules/commercial/shared";

async function contactMatches(supabase: Awaited<ReturnType<typeof createClient>>, contactId: string | null, companyId: string | null) {
  if (!contactId || !companyId) return true;
  const { data } = await supabase.from("contacts").select("company_id").eq("id", contactId).maybeSingle();
  return data?.company_id === companyId;
}

export async function saveTicket(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "tickets.update" : "tickets.create");
  if (!g.ok) return g.state;
  const parsed = ticketSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const supabase = await createClient();
  if (!(await contactMatches(supabase, d.contactId, d.companyId))) return { fieldErrors: { contactId: "Contato de outra empresa" }, values: formValues(fd) };
  // Quem não vê os tickets de todos assume o ticket que abre, senão ele sumiria da própria lista.
  const readAll = g.session.permissions.has("tickets.read_all");
  const row: Record<string, unknown> = {
    subject: d.subject, category: d.category, priority: d.priority, status: d.status, company_id: d.companyId, contact_id: d.contactId,
    assignee_id: readAll ? d.assigneeId : g.session.profile.id, description: d.description, solution: d.solution,
  };
  if (d.dueAt) row.due_at = d.dueAt;
  if (id) {
    if (!readAll) delete row.assignee_id;
    const { error } = await supabase.from("tickets").update(row).eq("id", id);
    if (error) return { error: dbErrorMessage(error, "Não foi possível salvar o ticket."), values: formValues(fd) };
    revalidatePath(`/tickets/${id}`);
    revalidatePath("/tickets");
    revalidatePath("/dashboard");
    return { ok: true, message: "Ticket atualizado." };
  }
  const { data, error } = await supabase.from("tickets").insert(row).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error, "Não foi possível abrir o ticket."), values: formValues(fd) };
  revalidatePath("/tickets");
  revalidatePath("/dashboard");
  redirect(`/tickets/${data.id}?novo=1`);
}

export async function addTicketNote(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("tickets.update");
  if (!g.ok) return g.state;
  const parsed = noteSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const supabase = await createClient();
  const { error } = await supabase.from("ticket_notes").insert({ ticket_id: parsed.data.ticketId, body: parsed.data.body, kind: "comentario" });
  if (error) return { error: dbErrorMessage(error, "Não foi possível comentar."), values: formValues(fd) };
  revalidatePath(`/tickets/${parsed.data.ticketId}`);
  return { ok: true, message: "Comentário adicionado." };
}
