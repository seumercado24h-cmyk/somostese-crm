import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/services/session";
import { getBranding } from "@/lib/branding";
import { resetBranding } from "@/modules/settings/branding";
import { BrandForm } from "./brand-form";

export const metadata = { title: "Marca" };

export default async function BrandPage() {
  const s = await requirePermission("settings.read");
  const branding = await getBranding();
  const canEdit = s.permissions.has("settings.update");
  return (
    <Card>
      <CardHeader>
        <CardTitle>Marca</CardTitle>
        <CardDescription>Nome, cores e logos que aparecem no sistema, na tela de login, no app instalado e nas propostas impressas.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {branding.isDefault && <Alert type="info">Usando a identidade padrão SOMOSTESE.</Alert>}
        {canEdit ? <BrandForm branding={branding} /> : <p className="text-sm text-muted-foreground">Somente administradores podem alterar a marca.</p>}
        {canEdit && !branding.isDefault && (
          <form action={resetBranding} className="border-t border-border pt-4">
            <Button type="submit" variant="ghost" size="sm">Voltar para a identidade padrão</Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
