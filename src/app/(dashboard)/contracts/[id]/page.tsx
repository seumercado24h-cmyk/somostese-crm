import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FolderKanban } from "lucide-react";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { CONTRACT_STATUS } from "@/lib/validation/commercial";
import { formatCurrency, formatDate } from "@/lib/formatting";
import { companyName, loadCompanyOptions } from "@/modules/commercial/queries";
import { ContractForm } from "../contract-form";

export const metadata = { title: "Contrato" };

export default async function ContractPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("contracts.read");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: k } = await supabase.from("contracts").select("*, company:companies(id, legal_name, trade_name), sale:sales(id, sold_at, status)").eq("id", id).maybeSingle();
  if (!k) notFound();
  const company = k.company as unknown as { id: string; legal_name: string; trade_name: string | null } | null;
  const sale = k.sale as unknown as { id: string; sold_at: string; status: string } | null;
  const companies = s.permissions.has("contracts.update") ? await loadCompanyOptions() : [];
  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      {sp.novo && <Alert type="success">Contrato criado.</Alert>}
      <div>
        <p className="text-sm"><Link href="/contracts" className="text-muted-foreground hover:underline">Contratos</Link></p>
        <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold">{k.number ? `${k.number} · ` : ""}{k.title}<Badge variant={k.status === "ativo" ? "success" : "outline"}>{CONTRACT_STATUS[k.status as keyof typeof CONTRACT_STATUS]}</Badge></h2>
        <p className="text-sm text-muted-foreground">
          {company && <Link className="font-medium text-foreground hover:underline" href={`/companies/${company.id}`}>{companyName(company)}</Link>}
          {sale && <> · gerado pela venda de {formatDate(sale.sold_at)}{sale.status === "cancelada" ? " (cancelada)" : ""}</>}
        </p>
        {s.permissions.has("projects.create") && k.status === "ativo" && (
          <Button size="sm" variant="outline" className="mt-3" asChild><Link href={`/projects/new?contract=${k.id}`}><FolderKanban aria-hidden />Criar projeto deste contrato</Link></Button>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardHeader><CardDescription>Valor mensal</CardDescription><CardTitle className="text-2xl">{formatCurrency(Number(k.monthly_value))}</CardTitle></CardHeader></Card>
        <Card><CardHeader><CardDescription>Vigência</CardDescription><CardTitle className="text-lg">{k.start_date ? formatDate(k.start_date) : "—"} {k.end_date ? `a ${formatDate(k.end_date)}` : "· indeterminado"}</CardTitle></CardHeader></Card>
        <Card><CardHeader><CardDescription>Renovação</CardDescription><CardTitle className="text-2xl">{k.renewal_date ? formatDate(k.renewal_date) : "—"}</CardTitle></CardHeader></Card>
      </div>
      {s.permissions.has("contracts.update") && (
        <Card>
          <CardHeader><CardTitle>Editar contrato</CardTitle><CardDescription>Mudar o status ou o valor mensal atualiza também o fee recorrente (MRR) ligado a este contrato.</CardDescription></CardHeader>
          <CardContent>
            <ContractForm companies={companies} contract={{ id: k.id, company_id: k.company_id, title: k.title, number: k.number, status: k.status, start_date: k.start_date, end_date: k.end_date, renewal_date: k.renewal_date, monthly_value: Number(k.monthly_value), total_value: Number(k.total_value) }} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
