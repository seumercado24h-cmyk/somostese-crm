import Link from "next/link";
import { MessageCircle, Plus, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ListFilters, Pager, buildHref, pageFrom, str } from "@/components/data/list-filters";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { LEAD_SOURCES, LEAD_STATUS, LEAD_TEMPERATURE } from "@/lib/validation/commercial";
import { formatPhone, onlyDigits, whatsappLink } from "@/lib/validation/br";
import { formatDate } from "@/lib/formatting";
import { ilikeTerm, loadMembers } from "@/modules/commercial/queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "Leads" };
const PAGE = 30;
const tempVariant = { frio: "outline", morno: "warning", quente: "destructive" } as const;
const TABS = [
  { key: "abertos", label: "Em aberto" },
  { key: "novo", label: "Novos" },
  { key: "em_contato", label: "Em contato" },
  { key: "qualificado", label: "Qualificados" },
  { key: "convertido", label: "Convertidos" },
  { key: "desqualificado", label: "Desqualificados" },
  { key: "todos", label: "Todos" },
];

export default async function LeadsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("leads.read");
  const sp = await searchParams;
  const q = str(sp.q);
  const tab = str(sp.tab) ?? "abertos";
  const owner = str(sp.owner);
  const source = str(sp.source);
  const temperature = str(sp.temperature);
  const page = pageFrom(sp.page);
  const supabase = await createClient();

  let query = supabase
    .from("leads")
    .select("id, name, company_name, whatsapp, phone, email, source, status, temperature, priority, entered_at, last_contact_at, owner:profiles!leads_owner_id_fkey(full_name), service:services(name)", { count: "exact" })
    .order("entered_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (tab === "abertos") query = query.in("status", ["novo", "em_contato", "qualificado"]);
  else if (tab !== "todos") query = query.eq("status", tab);
  if (owner) query = query.eq("owner_id", owner);
  if (source) query = query.eq("source", source);
  if (temperature) query = query.eq("temperature", temperature);
  if (q) {
    const t = ilikeTerm(q);
    const d = onlyDigits(q);
    query = query.or(d.length >= 4 ? `whatsapp.like.%${d}%,phone.like.%${d}%,cnpj.like.%${d}%` : `name.ilike.${t},company_name.ilike.${t},email.ilike.${t}`);
  }
  const [{ data, count, error }, members] = await Promise.all([query, loadMembers()]);
  if (error) throw new Error(error.message);
  const href = (p: Record<string, string | number | undefined>) => buildHref("/leads", { q, tab, owner, source, temperature, ...p });

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Leads"
        description="Quem pediu orçamento ou demonstrou interesse. Qualifique e converta em empresa e negociação."
        actions={s.permissions.has("leads.create") ? <Button asChild><Link href="/leads/new"><Plus aria-hidden />Novo lead</Link></Button> : undefined}
      />
      <nav aria-label="Status do lead" className="mb-4 flex gap-1 overflow-x-auto">
        {TABS.map((t) => (
          <Link key={t.key} href={href({ tab: t.key === "abertos" ? undefined : t.key, page: 1 })} aria-current={tab === t.key ? "page" : undefined}
            className={cn("whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium", tab === t.key ? "bg-brand-black text-brand-cream" : "text-muted-foreground hover:bg-muted")}>
            {t.label}
          </Link>
        ))}
      </nav>
      <ListFilters
        action="/leads"
        q={q}
        placeholder="Buscar por nome, empresa, e-mail ou telefone"
        clearHref={tab === "abertos" ? "/leads" : `/leads?tab=${tab}`}
        hidden={{ tab: tab === "abertos" ? undefined : tab }}
        selects={[
          { name: "owner", label: "Responsável", value: owner, options: members.map((m) => ({ value: m.id, label: m.name })) },
          { name: "source", label: "Origem", value: source, options: LEAD_SOURCES.map((x) => ({ value: x, label: x })) },
          { name: "temperature", label: "Temperatura", value: temperature, options: Object.entries(LEAD_TEMPERATURE).map(([value, label]) => ({ value, label })) },
        ]}
      />
      <Card>
        <CardContent className="p-0 sm:p-2">
          {!data?.length ? (
            <EmptyState icon={UserPlus} title="Nenhum lead aqui" description="Cadastre cada pedido de orçamento que chegar pelo site, WhatsApp ou Instagram." />
          ) : (
            <Table className="min-w-[820px]">
              <THead><TR><TH>Lead</TH><TH>Contato</TH><TH>Origem / interesse</TH><TH>Responsável</TH><TH>Entrada</TH><TH>Status</TH></TR></THead>
              <TBody>
                {data.map((l) => {
                  const wa = whatsappLink(l.whatsapp);
                  return (
                    <TR key={l.id}>
                      <TD>
                        <Link href={`/leads/${l.id}`} className="font-semibold hover:text-primary hover:underline">{l.name}</Link>
                        <p className="flex items-center gap-1 text-xs text-muted-foreground">{l.company_name}<Badge variant={tempVariant[l.temperature as keyof typeof tempVariant]}>{LEAD_TEMPERATURE[l.temperature as keyof typeof LEAD_TEMPERATURE]}</Badge></p>
                      </TD>
                      <TD className="whitespace-nowrap">{wa ? <a className="inline-flex items-center gap-1 text-link hover:underline" href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-3.5" aria-hidden />{formatPhone(l.whatsapp)}</a> : l.phone ? formatPhone(l.phone) : l.email ?? "—"}</TD>
                      <TD><p>{l.source ?? "—"}</p><p className="text-xs text-muted-foreground">{(l.service as unknown as { name: string } | null)?.name}</p></TD>
                      <TD>{(l.owner as unknown as { full_name: string } | null)?.full_name ?? "—"}</TD>
                      <TD className="whitespace-nowrap"><p>{formatDate(l.entered_at)}</p><p className="text-xs text-muted-foreground">{l.last_contact_at ? `últ. contato ${formatDate(l.last_contact_at)}` : "sem contato registrado"}</p></TD>
                      <TD><Badge variant={l.status === "convertido" ? "success" : l.status === "desqualificado" ? "outline" : l.status === "qualificado" ? "brand" : "neutral"}>{LEAD_STATUS[l.status as keyof typeof LEAD_STATUS]}</Badge></TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Pager page={page} pageSize={PAGE} total={count ?? 0} hrefFor={(p) => href({ page: p })} />
    </div>
  );
}
