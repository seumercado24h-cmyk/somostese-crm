import Link from "next/link";
import { notFound } from "next/navigation";
import { AtSign, FilePlus2, Globe, KanbanSquare, Pencil, ShoppingBag, Trash2, HeartPulse } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ContactsPanel } from "@/components/commercial/contacts-panel";
import { InteractionForm } from "@/components/commercial/interaction-form";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { COMPANY_SIZES, COMPANY_STATUS, CONTRACT_STATUS, INTERACTION_TYPES, PROPOSAL_STATUS } from "@/lib/validation/commercial";
import { formatCep, formatCnpj } from "@/lib/validation/br";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/formatting";
import { deleteCompany } from "@/modules/commercial/companies";
import { statusVariant } from "../companies-list";

export const metadata = { title: "Empresa" };

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words text-sm">{children || "—"}</dd>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

export default async function CompanyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("companies.read");
  const { id } = await params;
  const sp = await searchParams;
  const can = (p: string) => s.permissions.has(p);
  const supabase = await createClient();

  const { data: c } = await supabase
    .from("companies")
    .select("*, owner:profiles!companies_account_owner_id_fkey(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();

  const [contacts, opps, proposals, sales, contracts, subs, interactions] = await Promise.all([
    can("contacts.read") ? supabase.from("contacts").select("id, company_id, full_name, job_title, phone, whatsapp, email, cpf, is_primary, is_authorized, notes").eq("company_id", id).order("is_primary", { ascending: false }).order("full_name") : null,
    can("opportunities.read") ? supabase.from("opportunities").select("id, title, amount, recurring_amount, status, expected_close_date, stage:pipeline_stages(name), owner:profiles!opportunities_owner_id_fkey(full_name)").eq("company_id", id).order("created_at", { ascending: false }) : null,
    can("proposals.read") ? supabase.from("proposals").select("id, number, title, status, monthly_amount, one_time_amount, valid_until, created_at").eq("company_id", id).order("created_at", { ascending: false }) : null,
    can("sales.read") ? supabase.from("sales").select("id, amount, one_time_amount, recurring_amount, sold_at, status, seller:profiles!sales_seller_id_fkey(full_name)").eq("company_id", id).order("sold_at", { ascending: false }) : null,
    can("contracts.read") ? supabase.from("contracts").select("id, number, title, status, start_date, end_date, monthly_value").eq("company_id", id).order("start_date", { ascending: false }) : null,
    supabase.from("subscriptions").select("monthly_amount, status").eq("company_id", id),
    can("interactions.read") ? supabase.from("interactions").select("id, type, summary, occurred_at, author:profiles!interactions_profile_id_fkey(full_name)").eq("company_id", id).order("occurred_at", { ascending: false }).limit(50) : null,
  ]);

  const name = c.trade_name || c.legal_name;
  const owner = (c.owner as unknown as { full_name: string } | null)?.full_name;
  const mrr = (subs.data ?? []).filter((x) => x.status === "ativa").reduce((a, x) => a + Number(x.monthly_amount), 0);
  const sold = (sales?.data ?? []).filter((x) => x.status === "confirmada").reduce((a, x) => a + Number(x.amount), 0);
  const openOpps = (opps?.data ?? []).filter((o) => o.status === "aberta");
  const pipeline = openOpps.reduce((a, o) => a + Number(o.amount) + Number(o.recurring_amount), 0);
  const address = [c.street && `${c.street}${c.number ? `, ${c.number}` : ""}`, c.district, c.city && `${c.city}${c.state ? `/${c.state}` : ""}`, c.zip && `CEP ${formatCep(c.zip)}`].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      {sp.novo && <Alert type="success">Empresa cadastrada. Agora adicione os contatos e, se houver, a negociação.</Alert>}
      {sp.salvo && <Alert type="success">Alterações salvas.</Alert>}
      {sp.venda && <Alert type="success" title="Venda registrada">A empresa agora é cliente. Se havia fee mensal, o contrato e a cobrança recorrente foram criados e já contam no MRR.</Alert>}
      {sp.erro && <Alert type="error">{sp.erro}</Alert>}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className="text-sm"><Link href={c.status === "cliente" ? "/clients" : "/companies"} className="text-muted-foreground hover:underline">{c.status === "cliente" ? "Clientes" : "Empresas"}</Link></p>
          <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold">{name}<Badge variant={statusVariant[c.status]}>{COMPANY_STATUS[c.status as keyof typeof COMPANY_STATUS]}</Badge>{c.classification && <Badge variant="outline">Classe {c.classification}</Badge>}</h2>
          <p className="text-sm text-muted-foreground">{c.trade_name ? c.legal_name : ""}{c.cnpj ? `${c.trade_name ? " · " : ""}CNPJ ${formatCnpj(c.cnpj)}` : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {c.status === "cliente" && can("customer_success.read") && <Button variant="outline" size="sm" asChild><Link href={`/customer-success/${c.id}`}><HeartPulse aria-hidden />Customer Success</Link></Button>}
          {can("opportunities.create") && <Button variant="outline" size="sm" asChild><Link href={`/opportunities/new?company=${c.id}`}><KanbanSquare aria-hidden />Nova negociação</Link></Button>}
          {can("proposals.create") && <Button variant="outline" size="sm" asChild><Link href={`/proposals/new?company=${c.id}`}><FilePlus2 aria-hidden />Nova proposta</Link></Button>}
          {can("sales.create") && <Button size="sm" asChild><Link href={`/sales/new?company=${c.id}`}><ShoppingBag aria-hidden />Registrar venda</Link></Button>}
          {can("companies.update") && <Button variant="secondary" size="sm" asChild><Link href={`/companies/${c.id}/edit`}><Pencil aria-hidden />Editar</Link></Button>}
          {can("companies.delete") && (
            <form action={deleteCompany}>
              <input type="hidden" name="id" value={c.id} />
              <ConfirmSubmit ariaLabel="Excluir empresa" title={`Excluir ${name}?`} description="Contatos e histórico desta empresa também serão removidos. Empresas com vendas ou contratos não podem ser excluídas: mude o status para Inativo.">
                <Trash2 className="size-4" />
              </ConfirmSubmit>
            </form>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Fee mensal ativo" value={formatCurrency(mrr)} />
        <Stat label="Total vendido" value={formatCurrency(sold)} hint={`${(sales?.data ?? []).filter((x) => x.status === "confirmada").length} venda(s)`} />
        <Stat label="Em negociação" value={formatCurrency(pipeline)} hint={`${openOpps.length} negociação(ões) aberta(s)`} />
        <Stat label="Cliente desde" value={c.customer_since ? formatDate(c.customer_since) : "—"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle>Dados cadastrais</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid gap-3">
              <Info label="Responsável">{owner}</Info>
              <Info label="Segmento">{c.segment}</Info>
              <Info label="Porte">{c.size ? COMPANY_SIZES[c.size as keyof typeof COMPANY_SIZES] : null}</Info>
              <Info label="Origem">{c.source}</Info>
              <Info label="Inscrição estadual">{c.state_registration}</Info>
              <Info label="Endereço">{address}</Info>
              <Info label="Canais">
                {c.website || c.instagram ? (
                  <span className="flex flex-col gap-1">
                    {c.website && <a className="inline-flex items-center gap-1 text-link hover:underline" href={c.website.startsWith("http") ? c.website : `https://${c.website}`} target="_blank" rel="noopener noreferrer"><Globe className="size-3.5" aria-hidden />{c.website}</a>}
                    {c.instagram && <a className="inline-flex items-center gap-1 text-link hover:underline" href={`https://instagram.com/${c.instagram.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer"><AtSign className="size-3.5" aria-hidden />{c.instagram}</a>}
                  </span>
                ) : null}
              </Info>
              {c.notes && <Info label="Observações"><span className="whitespace-pre-line">{c.notes}</span></Info>}
            </dl>
          </CardContent>
        </Card>

        {contacts && (
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>Contatos</CardTitle><CardDescription>Quem decide, quem aprova e por onde falar.</CardDescription></CardHeader>
            <CardContent>
              <ContactsPanel companyId={c.id} contacts={contacts.data ?? []} canCreate={can("contacts.create")} canUpdate={can("contacts.update")} canDelete={can("contacts.delete")} />
            </CardContent>
          </Card>
        )}
      </div>

      {opps && (
        <Card>
          <CardHeader><CardTitle>Negociações</CardTitle></CardHeader>
          <CardContent className="p-0 sm:px-2">
            {!opps.data?.length ? <p className="px-6 pb-6 text-sm text-muted-foreground">Nenhuma negociação.</p> : (
              <Table className="min-w-[640px]">
                <THead><TR><TH>Negociação</TH><TH>Etapa</TH><TH>Responsável</TH><TH className="text-right">Projeto</TH><TH className="text-right">Mensal</TH></TR></THead>
                <TBody>{opps.data.map((o) => (
                  <TR key={o.id}>
                    <TD><Link className="font-semibold hover:underline" href={`/opportunities/${o.id}`}>{o.title}</Link></TD>
                    <TD>{o.status === "aberta" ? (o.stage as unknown as { name: string } | null)?.name : <Badge variant={o.status === "ganha" ? "success" : "outline"}>{o.status === "ganha" ? "Ganha" : "Perdida"}</Badge>}</TD>
                    <TD>{(o.owner as unknown as { full_name: string } | null)?.full_name ?? "—"}</TD>
                    <TD className="text-right tabular-nums">{formatCurrency(o.amount)}</TD>
                    <TD className="text-right tabular-nums">{formatCurrency(o.recurring_amount)}</TD>
                  </TR>
                ))}</TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {proposals && (
          <Card>
            <CardHeader><CardTitle>Propostas</CardTitle></CardHeader>
            <CardContent>
              {!proposals.data?.length ? <p className="text-sm text-muted-foreground">Nenhuma proposta.</p> : (
                <ul className="divide-y divide-border">{proposals.data.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0"><Link className="font-semibold hover:underline" href={`/proposals/${p.id}`}>#{p.number} · {p.title}</Link><p className="text-xs text-muted-foreground">{formatDate(p.created_at)}{p.monthly_amount > 0 ? ` · ${formatCurrency(p.monthly_amount)}/mês` : ""}{p.one_time_amount > 0 ? ` · ${formatCurrency(p.one_time_amount)} projeto` : ""}</p></div>
                    <Badge variant={p.status === "aceita" ? "success" : p.status === "recusada" || p.status === "expirada" ? "outline" : "neutral"}>{PROPOSAL_STATUS[p.status as keyof typeof PROPOSAL_STATUS]}</Badge>
                  </li>
                ))}</ul>
              )}
            </CardContent>
          </Card>
        )}
        {sales && (
          <Card>
            <CardHeader><CardTitle>Vendas</CardTitle></CardHeader>
            <CardContent>
              {!sales.data?.length ? <p className="text-sm text-muted-foreground">Nenhuma venda registrada.</p> : (
                <ul className="divide-y divide-border">{sales.data.map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0"><Link className="font-semibold hover:underline" href={`/sales?q=${encodeURIComponent(name)}`}>{formatDate(x.sold_at)}</Link><p className="text-xs text-muted-foreground">{(x.seller as unknown as { full_name: string } | null)?.full_name ?? "—"}{x.one_time_amount > 0 ? ` · Projeto ${formatCurrency(x.one_time_amount)}` : ""}{x.recurring_amount > 0 ? ` · Fee ${formatCurrency(x.recurring_amount)}/mês` : ""}</p></div>
                    {x.status === "cancelada" ? <Badge variant="outline">Cancelada</Badge> : <span className="font-semibold tabular-nums">{formatCurrency(x.amount)}</span>}
                  </li>
                ))}</ul>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {contracts && (
        <Card>
          <CardHeader><CardTitle>Contratos</CardTitle></CardHeader>
          <CardContent>
            {!contracts.data?.length ? <p className="text-sm text-muted-foreground">Nenhum contrato. Contratos de fee mensal são criados automaticamente ao registrar uma venda com valor mensal.</p> : (
              <ul className="divide-y divide-border">{contracts.data.map((k) => (
                <li key={k.id} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between">
                  <div><Link className="font-semibold hover:underline" href={`/contracts/${k.id}`}>{k.number ? `${k.number} · ` : ""}{k.title}</Link><p className="text-xs text-muted-foreground">{k.start_date ? formatDate(k.start_date) : "sem início"}{k.end_date ? ` até ${formatDate(k.end_date)}` : " · prazo indeterminado"}</p></div>
                  <div className="flex items-center gap-3"><span className="tabular-nums">{formatCurrency(k.monthly_value)}/mês</span><Badge variant={k.status === "ativo" ? "success" : "outline"}>{CONTRACT_STATUS[k.status as keyof typeof CONTRACT_STATUS]}</Badge></div>
                </li>
              ))}</ul>
            )}
          </CardContent>
        </Card>
      )}

      {interactions && (
        <Card>
          <CardHeader><CardTitle>Histórico</CardTitle><CardDescription>Ligações, mensagens, reuniões e anotações sobre esta empresa.</CardDescription></CardHeader>
          <CardContent className="grid gap-6">
            {can("interactions.create") && <InteractionForm companyId={c.id} />}
            {!interactions.data?.length ? <p className="text-sm text-muted-foreground">Nada registrado ainda.</p> : (
              <ol className="grid gap-3 border-l-2 border-border pl-4">
                {interactions.data.map((i) => (
                  <li key={i.id}>
                    <p className="text-xs text-muted-foreground"><span className="font-semibold text-foreground">{INTERACTION_TYPES[i.type as keyof typeof INTERACTION_TYPES]}</span> · {formatDateTime(i.occurred_at)} · {(i.author as unknown as { full_name: string } | null)?.full_name ?? "—"}</p>
                    <p className="whitespace-pre-line text-sm">{i.summary}</p>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
