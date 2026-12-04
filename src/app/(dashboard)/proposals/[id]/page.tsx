import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeDollarSign, Printer, Send, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { PROPOSAL_STATUS, PROPOSAL_STATUS_VARIANT } from "@/lib/validation/commercial";
import { formatCurrency, formatDate, todayIso } from "@/lib/formatting";
import { deleteProposalItem, setProposalStatus } from "@/modules/commercial/proposals";
import { companyName, loadCompanyOptions, loadServiceOptions } from "@/modules/commercial/queries";
import { ProposalForm } from "../proposal-form";
import { ProposalItemForm } from "./item-form";

export const metadata = { title: "Proposta" };


function StatusButton({ id, status, label, variant = "outline" }: { id: string; status: string; label: string; variant?: "outline" | "ghost" | "secondary" }) {
  return (
    <form action={setProposalStatus}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={status} />
      <Button type="submit" size="sm" variant={variant}>{status === "enviada" && <Send aria-hidden />}{label}</Button>
    </form>
  );
}

export default async function ProposalPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("proposals.read");
  const { id } = await params;
  const sp = await searchParams;
  const can = (p: string) => s.permissions.has(p);
  const supabase = await createClient();
  const { data: p } = await supabase.from("proposals").select("*, company:companies(id, legal_name, trade_name), opportunity:opportunities(id, title, status)").eq("id", id).maybeSingle();
  if (!p) notFound();
  const [{ data: items }, services, companies, { data: opps }] = await Promise.all([
    supabase.from("proposal_items").select("id, description, billing_type, quantity, unit_price, discount, total").eq("proposal_id", id).order("created_at"),
    loadServiceOptions(), loadCompanyOptions(),
    supabase.from("opportunities").select("id, title, company_id").eq("status", "aberta").order("title").limit(1000),
  ]);
  const company = p.company as unknown as { id: string; legal_name: string; trade_name: string | null } | null;
  const opp = p.opportunity as unknown as { id: string; title: string; status: string } | null;
  const locked = p.status === "aceita";
  const editable = !locked && can("proposals.update");
  const expired = p.valid_until && p.valid_until < todayIso() && ["rascunho", "enviada"].includes(p.status);
  const mrr = Number(p.monthly_amount);
  const one = Number(p.one_time_amount);
  const qs = new URLSearchParams({ ...(company ? { company: company.id } : {}), ...(opp && opp.status === "aberta" ? { opportunity: opp.id } : {}), proposal: p.id }).toString();
  const oppsWithCurrent = opp && !opps?.some((o) => o.id === opp.id) ? [...(opps ?? []), { id: opp.id, title: opp.title, company_id: p.company_id }] : opps ?? [];

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      {sp.nova && <Alert type="success">Proposta criada. Agora adicione os serviços abaixo.</Alert>}
      {sp.erro && <Alert type="error">{sp.erro}</Alert>}
      {expired && <Alert type="warning">A validade desta proposta venceu em {formatDate(p.valid_until!)}. Atualize a data ou marque como expirada.</Alert>}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm"><Link href="/proposals" className="text-muted-foreground hover:underline">Propostas</Link></p>
          <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold">#{p.number} · {p.title}<Badge variant={PROPOSAL_STATUS_VARIANT[p.status as keyof typeof PROPOSAL_STATUS_VARIANT]}>{PROPOSAL_STATUS[p.status as keyof typeof PROPOSAL_STATUS]}</Badge></h2>
          <p className="text-sm text-muted-foreground">
            {company ? <Link className="font-medium text-foreground hover:underline" href={`/companies/${company.id}`}>{companyName(company)}</Link> : "Sem empresa"}
            {opp && <> · negociação <Link className="hover:underline" href={`/opportunities/${opp.id}`}>{opp.title}</Link></>}
            {p.sent_at && <> · enviada em {formatDate(p.sent_at)}</>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild><Link href={`/imprimir/proposta/${p.id}`} target="_blank"><Printer aria-hidden />Imprimir / PDF</Link></Button>
          {!locked && can("sales.create") && company && (items?.length ?? 0) > 0 && <Button size="sm" asChild><Link href={`/sales/new?${qs}`}><BadgeDollarSign aria-hidden />Cliente aceitou: registrar venda</Link></Button>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardHeader><CardDescription>Fee mensal</CardDescription><CardTitle className="text-2xl">{formatCurrency(mrr)}</CardTitle></CardHeader></Card>
        <Card><CardHeader><CardDescription>Projeto (valor único)</CardDescription><CardTitle className="text-2xl">{formatCurrency(one)}</CardTitle></CardHeader></Card>
        <Card><CardHeader><CardDescription>{p.contract_months ? `Valor do contrato (${p.contract_months} meses + projeto)` : "Validade"}</CardDescription><CardTitle className="text-2xl">{p.contract_months ? formatCurrency(mrr * p.contract_months + one) : p.valid_until ? formatDate(p.valid_until) : "—"}</CardTitle></CardHeader></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Itens</CardTitle><CardDescription>Cada serviço pode ser cobrado como fee mensal ou como projeto de valor único.</CardDescription></CardHeader>
        <CardContent className="grid gap-6">
          {!items?.length ? <p className="text-sm text-muted-foreground">Nenhum item ainda.</p> : (
            <Table className="min-w-[640px]">
              <THead><TR><TH>Descrição</TH><TH>Cobrança</TH><TH className="text-right">Qtd.</TH><TH className="text-right">Valor</TH><TH className="text-right">Desconto</TH><TH className="text-right">Total</TH>{editable && <TH><span className="sr-only">Ações</span></TH>}</TR></THead>
              <TBody>
                {items.map((i) => (
                  <TR key={i.id}>
                    <TD className="font-medium">{i.description}</TD>
                    <TD><Badge variant={i.billing_type === "mensal" ? "brand" : "outline"}>{i.billing_type === "mensal" ? "Mensal" : "Projeto"}</Badge></TD>
                    <TD className="text-right">{Number(i.quantity).toLocaleString("pt-BR")}</TD>
                    <TD className="text-right">{formatCurrency(Number(i.unit_price))}</TD>
                    <TD className="text-right">{Number(i.discount) ? `− ${formatCurrency(Number(i.discount))}` : "—"}</TD>
                    <TD className="text-right font-semibold">{formatCurrency(Number(i.total))}{i.billing_type === "mensal" && <span className="text-xs font-normal">/mês</span>}</TD>
                    {editable && (
                      <TD>
                        <form action={deleteProposalItem}>
                          <input type="hidden" name="id" value={i.id} /><input type="hidden" name="proposalId" value={p.id} />
                          <ConfirmSubmit ariaLabel={`Remover ${i.description}`} title="Remover item?" description={`${i.description} sairá da proposta e os totais serão recalculados.`} confirmLabel="Remover"><Trash2 className="size-4" /></ConfirmSubmit>
                        </form>
                      </TD>
                    )}
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
          {editable && <div className="rounded-[var(--radius-control)] border border-border p-4"><p className="mb-3 font-semibold">Adicionar item</p><ProposalItemForm proposalId={p.id} services={services} /></div>}
        </CardContent>
      </Card>

      {editable && (
        <Card>
          <CardHeader><CardTitle>Situação</CardTitle><CardDescription>“Aceita” é marcada automaticamente quando você registra a venda.</CardDescription></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {p.status !== "enviada" && <StatusButton id={p.id} status="enviada" label="Marcar como enviada" variant="secondary" />}
            {p.status !== "recusada" && <StatusButton id={p.id} status="recusada" label="Cliente recusou" />}
            {p.status !== "expirada" && <StatusButton id={p.id} status="expirada" label="Expirou" />}
            {p.status !== "rascunho" && <StatusButton id={p.id} status="rascunho" label="Voltar para rascunho" variant="ghost" />}
          </CardContent>
        </Card>
      )}

      {editable ? (
        <Card>
          <CardHeader><CardTitle>Dados da proposta</CardTitle></CardHeader>
          <CardContent>
            <ProposalForm proposal={{ id: p.id, title: p.title, company_id: p.company_id, opportunity_id: p.opportunity_id, valid_until: p.valid_until, contract_months: p.contract_months, conditions: p.conditions, notes: p.notes }} companies={companies} opportunities={oppsWithCurrent} />
          </CardContent>
        </Card>
      ) : (p.conditions || p.notes) && (
        <Card><CardHeader><CardTitle>Condições</CardTitle></CardHeader><CardContent className="grid gap-2 text-sm"><p className="whitespace-pre-line">{p.conditions}</p>{p.notes && <p className="whitespace-pre-line text-muted-foreground">{p.notes}</p>}</CardContent></Card>
      )}
    </div>
  );
}
