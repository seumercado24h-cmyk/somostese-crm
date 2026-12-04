import { Package } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { ServiceForm } from "./service-form";
import { ServicesList } from "./services-list";

export const metadata = { title: "Serviços" };

export default async function ServicesPage() {
  const s = await requirePermission("services.read");
  const supabase = await createClient();
  const { data, error } = await supabase.from("services").select("id, name, category, description, billing_type, price, cost, is_active").order("is_active", { ascending: false }).order("name");
  if (error) throw new Error(error.message);
  const services = (data ?? []).map((x) => ({ ...x, price: Number(x.price), cost: Number(x.cost) }));
  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <PageHeader title="Serviços" description="O catálogo que alimenta propostas e vendas. Cadastre cada serviço da TESE com a forma de cobrança: fee mensal ou projeto." />
      <Card>
        <CardHeader><CardTitle>Catálogo</CardTitle><CardDescription>{services.length} serviço(s)</CardDescription></CardHeader>
        <CardContent>
          {services.length ? <ServicesList services={services} canUpdate={s.permissions.has("services.update")} /> : (
            <EmptyState icon={Package} title="Nenhum serviço cadastrado" description="Comece por Presença, Performance, Direção, Growth e Audiovisual, com o preço de referência de cada um." />
          )}
        </CardContent>
      </Card>
      {s.permissions.has("services.create") && (
        <Card>
          <CardHeader><CardTitle>Novo serviço</CardTitle></CardHeader>
          <CardContent><ServiceForm /></CardContent>
        </Card>
      )}
    </div>
  );
}
