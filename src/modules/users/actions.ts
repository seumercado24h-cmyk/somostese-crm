"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireSession } from "@/lib/services/session";
import { rateLimit } from "@/lib/services/request";
import { createUserSchema, profileSchema, teamSchema, updateMemberSchema } from "@/lib/validation/users";
import { passwordSchema } from "@/lib/validation/auth";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";

export async function createMember(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!s.permissions.has("users.create")) return { error: "Você não tem permissão para criar usuários." };
  const parsed = createUserSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  if (!(await rateLimit(`users.create:${s.user.id}`, 20, 3600))) return { error: "Limite de criação de usuários atingido. Tente mais tarde." };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.fullName },
  });
  if (error || !data.user) {
    const dup = error?.message.toLowerCase().includes("already");
    return { fieldErrors: dup ? { email: "Este e-mail já está cadastrado" } : undefined, error: dup ? undefined : "Não foi possível criar o usuário.", values: formValues(fd) };
  }
  const { error: profErr } = await admin.rpc("create_member_profile", {
    p_actor: s.user.id,
    p_user_id: data.user.id,
    p_role_key: parsed.data.role,
    p_full_name: parsed.data.fullName,
    p_email: parsed.data.email,
    p_team: parsed.data.teamId,
    p_job_title: parsed.data.jobTitle,
  });
  if (profErr) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: "Não foi possível vincular o usuário à organização. Nada foi gravado.", values: formValues(fd) };
  }
  revalidatePath("/settings/users");
  return { ok: true, message: `Usuário ${parsed.data.fullName} criado. Informe a senha inicial com segurança; ele poderá alterá-la em Meu perfil.` };
}

export async function updateMember(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!s.permissions.has("users.update")) return { error: "Você não tem permissão para editar usuários." };
  const parsed = updateMemberSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Dados inválidos." };
  if (parsed.data.id === s.user.id && (!parsed.data.isActive || parsed.data.role !== s.profile.role.key)) {
    return { error: "Você não pode desativar ou trocar o próprio perfil de acesso." };
  }
  const supabase = await createClient();
  const { data: role } = await supabase.from("roles").select("id").eq("key", parsed.data.role).single();
  if (!role) return { error: "Perfil de acesso inválido." };
  const { error } = await supabase
    .from("profiles")
    .update({ role_id: role.id, team_id: parsed.data.teamId, is_active: parsed.data.isActive })
    .eq("id", parsed.data.id);
  if (error) return { error: "Não foi possível salvar: " + error.message };
  // Bloqueia/libera também o login no Supabase Auth.
  const admin = createAdminClient();
  await admin.auth.admin.updateUserById(parsed.data.id, { ban_duration: parsed.data.isActive ? "none" : "876000h" });
  revalidatePath("/settings/users");
  return { ok: true, message: "Usuário atualizado." };
}

export async function createTeam(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!s.permissions.has("users.create")) return { error: "Você não tem permissão para criar equipes." };
  const parsed = teamSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const supabase = await createClient();
  const { error } = await supabase.from("teams").insert({ name: parsed.data.name, description: parsed.data.description });
  if (error) return { error: error.code === "23505" ? "Já existe uma equipe com esse nome." : "Não foi possível criar a equipe.", values: formValues(fd) };
  revalidatePath("/settings/users");
  return { ok: true, message: "Equipe criada." };
}

export async function updateOwnProfile(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  const parsed = profileSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName, phone: parsed.data.phone, job_title: parsed.data.jobTitle })
    .eq("id", s.user.id);
  if (error) return { error: "Não foi possível salvar o perfil." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Perfil atualizado." };
}

export async function changeOwnPassword(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  const current = String(fd.get("current") ?? "");
  const next = passwordSchema.safeParse(fd.get("password"));
  const fieldErrors: Record<string, string> = {};
  if (!current) fieldErrors.current = "Informe a senha atual";
  if (!next.success) fieldErrors.password = next.error.issues[0]!.message;
  if (next.success && fd.get("confirm") !== next.data) fieldErrors.confirm = "As senhas não conferem";
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  if (!(await rateLimit(`password:${s.user.id}`, 5, 900))) return { error: "Muitas tentativas. Aguarde 15 minutos." };
  const supabase = await createClient();
  const { error: authErr } = await supabase.auth.signInWithPassword({ email: s.profile.email, password: current });
  if (authErr) return { fieldErrors: { current: "Senha atual incorreta" } };
  const { error } = await supabase.auth.updateUser({ password: next.data! });
  if (error) return { error: "Não foi possível alterar a senha." };
  return { ok: true, message: "Senha alterada com sucesso." };
}

export async function removeMfaFactor(fd: FormData) {
  await requireSession();
  const factorId = String(fd.get("factorId") ?? "");
  const supabase = await createClient();
  await supabase.auth.mfa.unenroll({ factorId });
  revalidatePath("/settings/profile");
}
