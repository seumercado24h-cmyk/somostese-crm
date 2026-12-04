"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { closeConversationSchema, conversationSchema, messageSchema } from "@/lib/validation/operations";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "@/modules/commercial/shared";

export async function openConversation(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("service.create");
  if (!g.ok) return g.state;
  const parsed = conversationSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const supabase = await createClient();
  let companyId = d.companyId;
  if (d.contactId) {
    const { data: c } = await supabase.from("contacts").select("company_id").eq("id", d.contactId).maybeSingle();
    if (!c) return { fieldErrors: { contactId: "Contato não encontrado" }, values: formValues(fd) };
    if (companyId && c.company_id && c.company_id !== companyId) return { fieldErrors: { contactId: "Contato de outra empresa" }, values: formValues(fd) };
    companyId = companyId ?? c.company_id;
  }
  const readAll = g.session.permissions.has("service.read_all");
  const { data, error } = await supabase.from("conversations").insert({
    channel: d.channel, subject: d.subject, company_id: companyId, contact_id: d.contactId, priority: d.priority,
    assignee_id: readAll ? d.assigneeId ?? g.session.profile.id : g.session.profile.id, status: "aberta",
  }).select("id").single();
  if (error || !data) return { error: dbErrorMessage(error, "Não foi possível abrir o atendimento."), values: formValues(fd) };
  if (d.firstMessage) await supabase.from("messages").insert({ conversation_id: data.id, direction: "entrada", body: d.firstMessage, sender_contact_id: d.contactId });
  revalidatePath("/service");
  redirect(`/service/${data.id}`);
}

export async function addMessage(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("service.update");
  if (!g.ok) return g.state;
  const parsed = messageSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const supabase = await createClient();
  const { data: conv } = await supabase.from("conversations").select("id, status, contact_id").eq("id", d.conversationId).maybeSingle();
  if (!conv) return { error: "Atendimento não encontrado." };
  if (conv.status === "encerrada") return { error: "Atendimento encerrado. Reabra para registrar mensagens." };
  const { error } = await supabase.from("messages").insert({
    conversation_id: d.conversationId, direction: d.direction, body: d.body,
    sender_profile_id: d.direction === "entrada" ? null : g.session.profile.id, sender_contact_id: d.direction === "entrada" ? conv.contact_id : null,
  });
  if (error) return { error: dbErrorMessage(error, "Não foi possível registrar a mensagem."), values: formValues(fd) };
  revalidatePath(`/service/${d.conversationId}`);
  revalidatePath("/service");
  return { ok: true, message: "Registrado." };
}

export async function closeConversation(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("service.update");
  if (!g.ok) return g.state;
  const parsed = closeConversationSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.from("conversations").update({ status: "encerrada", satisfaction: parsed.data.satisfaction }).eq("id", parsed.data.id);
  if (error) return { error: dbErrorMessage(error, "Não foi possível encerrar.") };
  revalidatePath(`/service/${parsed.data.id}`);
  revalidatePath("/service");
  return { ok: true, message: "Atendimento encerrado." };
}

export async function reopenConversation(fd: FormData): Promise<void> {
  const g = await guard("service.update");
  if (!g.ok) return;
  const id = String(fd.get("id") ?? "");
  const supabase = await createClient();
  await supabase.from("conversations").update({ status: "aguardando_equipe" }).eq("id", id);
  revalidatePath(`/service/${id}`);
  revalidatePath("/service");
}

export async function assignConversation(fd: FormData): Promise<void> {
  const g = await guard("service.update");
  if (!g.ok || !g.session.permissions.has("service.read_all")) return;
  const id = String(fd.get("id") ?? "");
  const assignee = String(fd.get("assigneeId") ?? "") || null;
  const supabase = await createClient();
  await supabase.from("conversations").update({ assignee_id: assignee }).eq("id", id);
  revalidatePath(`/service/${id}`);
  revalidatePath("/service");
}
