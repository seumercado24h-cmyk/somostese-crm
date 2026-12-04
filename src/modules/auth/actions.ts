"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, rateLimit, siteOrigin } from "@/lib/services/request";
import { loginSchema, mfaCodeSchema, recoverSchema, resetPasswordSchema, setupSchema, slugify } from "@/lib/validation/auth";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";

function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard";
}

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };

  const ip = await clientIp();
  const allowed = await rateLimit(`login:${ip}:${parsed.data.email}`, 8, 900);
  if (!allowed) return { error: "Muitas tentativas. Aguarde 15 minutos e tente novamente.", values: formValues(fd) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { error: "E-mail ou senha incorretos.", values: formValues(fd) };
  }
  redirect(safeNext(fd.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordReset(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = recoverSchema.safeParse({ email: fd.get("email") });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const ip = await clientIp();
  if (!(await rateLimit(`recover:${ip}`, 5, 900))) {
    return { error: "Muitas solicitações. Aguarde alguns minutos." };
  }
  const supabase = await createClient();
  const origin = await siteOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=/redefinir-senha`,
  });
  if (error && error.status !== 429) {
    return { error: "Não foi possível enviar o e-mail agora. Verifique a configuração de e-mail (SMTP) do Supabase." };
  }
  // Mesma resposta para e-mails existentes ou não (evita enumeração de usuários).
  return { ok: true, message: "Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha." };
}

export async function updatePassword(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse({ password: fd.get("password"), confirm: fd.get("confirm") });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Link expirado. Solicite uma nova recuperação de senha." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.message.includes("different") ? "A nova senha deve ser diferente da atual." : "Não foi possível alterar a senha." };
  return { ok: true, message: "Senha alterada com sucesso." };
}

/** Instalação inicial: cria a organização e o primeiro administrador. */
export async function setupOrganization(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = setupSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };

  const expected = process.env.SETUP_TOKEN;
  if (!expected) return { error: "SETUP_TOKEN não configurado no servidor.", values: formValues(fd) };
  const ip = await clientIp();
  if (!(await rateLimit(`setup:${ip}`, 5, 900))) return { error: "Muitas tentativas. Aguarde 15 minutos." };
  if (parsed.data.setupToken !== expected) {
    return { fieldErrors: { setupToken: "Código de instalação inválido" }, values: formValues(fd) };
  }

  const admin = createAdminClient();
  const { data: boot } = await admin.rpc("is_bootstrapped");
  if (boot) return { error: "A organização já foi configurada. Entre com sua conta." };

  const { data: created, error: userErr } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.fullName },
  });
  if (userErr || !created.user) {
    return { error: userErr?.message.includes("already") ? "Este e-mail já está cadastrado." : "Não foi possível criar o usuário.", values: formValues(fd) };
  }
  const { error: bootErr } = await admin.rpc("bootstrap_organization", {
    p_name: parsed.data.organizationName,
    p_slug: slugify(parsed.data.organizationName),
    p_user_id: created.user.id,
    p_full_name: parsed.data.fullName,
    p_email: parsed.data.email,
  });
  if (bootErr) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { error: "Falha ao criar a organização. Nenhum dado foi gravado.", values: formValues(fd) };
  }

  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  redirect("/dashboard");
}

export async function verifyMfa(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = mfaCodeSchema.safeParse({ code: fd.get("code") });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const factorId = String(fd.get("factorId") ?? "");
  if (!factorId) return { error: "Fator de autenticação não encontrado." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await rateLimit(`mfa:${user.id}`, 10, 900))) return { error: "Muitas tentativas. Aguarde 15 minutos." };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: parsed.data.code });
  if (error) return { fieldErrors: { code: "Código inválido ou expirado" } };
  redirect("/dashboard");
}

export async function enrollMfa(): Promise<{ factorId?: string; qr?: string; secret?: string; error?: string }> {
  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  // Remove cadastros incompletos anteriores para permitir novo QR code.
  for (const f of factors?.all ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `TOTP ${Date.now()}` });
  if (error || !data) return { error: "Não foi possível iniciar o cadastro do autenticador." };
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}
