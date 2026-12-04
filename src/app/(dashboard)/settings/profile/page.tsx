import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { requireSession } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { removeMfaFactor } from "@/modules/users/actions";
import { PasswordForm, ProfileForm } from "./forms";

export const metadata = { title: "Meu perfil" };

export default async function ProfilePage() {
  const s = await requireSession();
  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const totp = factors?.totp?.filter((f) => f.status === "verified") ?? [];
  const mustMfa = s.profile.role.key === "admin" && s.profile.organization.settings?.mfa_required_for_admins;

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader><CardTitle>Dados pessoais</CardTitle><CardDescription>Perfil de acesso: {s.profile.role.name}</CardDescription></CardHeader>
        <CardContent><ProfileForm profile={s.profile} /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Senha</CardTitle></CardHeader>
        <CardContent><PasswordForm /></CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5 text-brand-orange" aria-hidden /> Verificação em duas etapas</CardTitle>
          <CardDescription>{totp.length ? "Ativa nesta conta." : "Proteja sua conta com um aplicativo autenticador."}</CardDescription>
        </CardHeader>
        <CardContent>
          {totp.length ? (
            <ul className="space-y-2">
              {totp.map((f) => (
                <li key={f.id} className="flex items-center justify-between rounded-[var(--radius-control)] border border-border px-3 py-2">
                  <span className="flex items-center gap-2 text-sm"><Badge variant="success">Ativo</Badge> Aplicativo autenticador</span>
                  {!mustMfa && (
                    <form action={removeMfaFactor}>
                      <input type="hidden" name="factorId" value={f.id} />
                      <ConfirmSubmit ariaLabel="Remover autenticador" title="Remover verificação em duas etapas?" description="Sua conta voltará a exigir apenas a senha." confirmLabel="Remover">
                        <span className="text-sm font-medium">Remover</span>
                      </ConfirmSubmit>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Link href="/mfa" className="text-sm font-semibold text-link hover:underline">Ativar verificação em duas etapas</Link>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
