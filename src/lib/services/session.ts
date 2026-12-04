import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PermissionSet } from "@/lib/permissions";

export type SessionProfile = {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  job_title: string | null;
  phone: string | null;
  organization: { id: string; name: string; settings: { mfa_required_for_admins?: boolean } };
  role: { key: string; name: string };
};

/** Carrega usuário, perfil e permissões (uma vez por requisição). */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: perms }, { data: aal }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, avatar_url, job_title, phone, is_active, organization:organizations(id, name, settings), role:roles(key, name)")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.rpc("my_permissions"),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);

  if (!profile || !profile.is_active) return { user, profile: null, permissions: new PermissionSet([]), aal } as const;
  return {
    user,
    profile: profile as unknown as SessionProfile,
    permissions: new PermissionSet((perms as string[] | null) ?? []),
    aal,
  } as const;
});

/** Exige sessão válida com perfil ativo e, se a política pedir, MFA. */
export async function requireSession() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!s.profile) redirect("/login?erro=perfil");
  const mustMfa = s.profile.role.key === "admin" && s.profile.organization.settings?.mfa_required_for_admins;
  const aal = s.aal?.currentLevel;
  const next = s.aal?.nextLevel;
  // Se o usuário tem MFA cadastrado, a sessão precisa estar em aal2. Se a política exige, precisa cadastrar.
  if ((next === "aal2" && aal !== "aal2") || (mustMfa && aal !== "aal2")) redirect("/mfa");
  return s as typeof s & { profile: SessionProfile };
}

export async function requirePermission(permission: string) {
  const s = await requireSession();
  if (!s.permissions.has(permission)) redirect("/sem-permissao");
  return s;
}
