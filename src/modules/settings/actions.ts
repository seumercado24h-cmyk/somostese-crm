"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/services/session";
import { goalSchema } from "@/lib/validation/users";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { z } from "zod";

const orgSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome").max(120),
  mfaRequired: z.enum(["on"]).optional(),
});

export async function updateOrganization(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!s.permissions.has("settings.update")) return { error: "Você não tem permissão para alterar a organização." };
  const parsed = orgSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const supabase = await createClient();
  const settings = { ...s.profile.organization.settings, mfa_required_for_admins: parsed.data.mfaRequired === "on" };
  const { error } = await supabase.from("organizations").update({ name: parsed.data.name, settings }).eq("id", s.profile.organization.id);
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Configurações salvas." };
}

export async function createGoal(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!s.permissions.has("goals.create")) return { error: "Você não tem permissão para cadastrar metas." };
  const parsed = goalSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const supabase = await createClient();
  const { error } = await supabase.from("goals").insert({
    profile_id: parsed.data.profileId,
    metric: parsed.data.metric,
    period_start: parsed.data.periodStart,
    period_end: parsed.data.periodEnd,
    target_value: parsed.data.target,
  });
  if (error) return { error: "Não foi possível salvar a meta.", values: formValues(fd) };
  revalidatePath("/settings/goals");
  revalidatePath("/dashboard");
  return { ok: true, message: "Meta cadastrada." };
}

export async function deleteGoal(fd: FormData) {
  const s = await requireSession();
  if (!s.permissions.has("goals.delete")) return;
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  await supabase.from("goals").delete().eq("id", id.data);
  revalidatePath("/settings/goals");
  revalidatePath("/dashboard");
}

export async function markNotificationsRead(fd: FormData) {
  await requireSession();
  const supabase = await createClient();
  const id = fd.get("id");
  const q = supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  if (typeof id === "string" && id) await q.eq("id", id);
  else await q;
  revalidatePath("/", "layout");
}
