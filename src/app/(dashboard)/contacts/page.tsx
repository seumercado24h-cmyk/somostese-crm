import Link from "next/link";
import { Contact as ContactIcon, MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ListFilters, Pager, buildHref, pageFrom, str } from "@/components/data/list-filters";
import { ContactForm } from "@/components/commercial/contact-form";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { formatPhone, onlyDigits, whatsappLink } from "@/lib/validation/br";
import { ilikeTerm, loadCompanyOptions } from "@/modules/commercial/queries";

export const metadata = { title: "Contatos" };
const PAGE = 30;

export default async function ContactsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await requirePermission("contacts.read");
  const sp = await searchParams;
  const q = str(sp.q);
  const page = pageFrom(sp.page);
  const supabase = await createClient();
  let query = supabase
    .from("contacts")
    .select("id, full_name, job_title, phone, whatsapp, email, is_primary, is_authorized, company:companies(id, legal_name, trade_name)", { count: "exact" })
    .order("full_name")
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (q) {
    const t = ilikeTerm(q);
    const d = onlyDigits(q);
    query = query.or(d.length >= 4 ? `full_name.ilike.${t},phone.like.%${d}%,whatsapp.like.%${d}%` : `full_name.ilike.${t},email.ilike.${t},job_title.ilike.${t}`);
  }
  const [{ data, count, error }, companies] = await Promise.all([query, s.permissions.has("contacts.create") ? loadCompanyOptions() : Promise.resolve(null)]);
  if (error) throw new Error(error.message);

  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <PageHeader title="Contatos" description="Todas as pessoas de contato. Para cadastrar dentro de uma empresa, abra a ficha da empresa." />
      <div>
        <ListFilters action="/contacts" q={q} placeholder="Buscar por nome, e-mail, cargo ou telefone" clearHref="/contacts" />
        <Card>
          <CardContent className="p-0 sm:p-2">
            {!data?.length ? <EmptyState icon={ContactIcon} title={q ? "Nenhum contato encontrado" : "Nenhum contato cadastrado"} /> : (
              <Table className="min-w-[680px]">
                <THead><TR><TH>Nome</TH><TH>Empresa</TH><TH>WhatsApp / telefone</TH><TH>E-mail</TH></TR></THead>
                <TBody>
                  {data.map((c) => {
                    const co = c.company as unknown as { id: string; legal_name: string; trade_name: string | null } | null;
                    const wa = whatsappLink(c.whatsapp);
                    return (
                      <TR key={c.id}>
                        <TD><p className="font-semibold">{c.full_name}</p><p className="flex flex-wrap gap-1 text-xs text-muted-foreground">{c.job_title}{c.is_primary && <Badge variant="brand">Principal</Badge>}{c.is_authorized && <Badge variant="outline">Autorizado</Badge>}</p></TD>
                        <TD>{co ? <Link className="hover:underline" href={`/companies/${co.id}`}>{co.trade_name || co.legal_name}</Link> : "—"}</TD>
                        <TD className="whitespace-nowrap">{wa ? <a className="inline-flex items-center gap-1 text-link hover:underline" href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-3.5" aria-hidden />{formatPhone(c.whatsapp)}</a> : c.phone ? formatPhone(c.phone) : "—"}</TD>
                        <TD>{c.email ? <a className="hover:underline" href={`mailto:${c.email}`}>{c.email}</a> : "—"}</TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Pager page={page} pageSize={PAGE} total={count ?? 0} hrefFor={(p) => buildHref("/contacts", { q, page: p })} />
      </div>
      {companies && (
        <Card>
          <CardHeader><CardTitle>Novo contato</CardTitle></CardHeader>
          <CardContent><ContactForm companies={companies} /></CardContent>
        </Card>
      )}
    </div>
  );
}
