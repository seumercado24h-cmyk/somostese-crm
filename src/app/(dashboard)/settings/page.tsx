import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { OrgForm } from "./org-form";

export const metadata = { title: "Configurações" };

const PROVIDER_LABELS: Record<string, string> = {
  whatsapp_business: "WhatsApp Business API", meta_ads: "Meta Ads", google_ads: "Google Ads", instagram: "Instagram",
  google_analytics: "Google Analytics", email_smtp: "E-mail (SMTP)", ia: "Provedor de IA", notificacoes: "Notificações",
  agendador_posts: "Agendador de posts", atendimento_externo: "Plataforma de atendimento",
};

export default async function SettingsPage() {
  const s = await requirePermission("settings.read");
  const supabase = await createClient();
  const { data: integrations } = s.permissions.has("integrations.read")
    ? await supabase.from("integrations").select("provider, status, last_sync_at, last_error")
    : { data: null };
  const byProvider = new Map((integrations ?? []).map((i) => [i.provider, i]));

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader><CardTitle>Organização e segurança</CardTitle><CardDescription>Dados da empresa e política de autenticação.</CardDescription></CardHeader>
        <CardContent>
          <OrgForm name={s.profile.organization.name} mfaRequired={!!s.profile.organization.settings?.mfa_required_for_admins} canEdit={s.permissions.has("settings.update")} />
        </CardContent>
      </Card>
      {integrations && (
        <Card>
          <CardHeader>
            <CardTitle>Integrações</CardTitle>
            <CardDescription>Nenhuma integração externa está conectada. Cada conexão será configurada com credenciais reais na fase correspondente, com registro de status, falhas e tentativas.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {Object.entries(PROVIDER_LABELS).map(([key, label]) => {
                const i = byProvider.get(key);
                const status = i?.status ?? "nao_configurada";
                return (
                  <li key={key} className="flex items-center justify-between gap-3 py-3">
                    <span className="text-sm font-medium">{label}</span>
                    <Badge variant={status === "conectada" ? "success" : status === "erro" ? "destructive" : "outline"}>
                      {status === "conectada" ? "Conectada" : status === "erro" ? "Erro" : status === "desconectada" ? "Desconectada" : "Não configurada"}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
