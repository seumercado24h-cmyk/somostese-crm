import { notFound } from "next/navigation";
import { BrandLogo } from "@/components/brand/brand-logo";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate } from "@/lib/formatting";
import { formatCnpj } from "@/lib/validation/br";
import { PrintButton } from "./print-button";
import { getBranding } from "@/lib/branding";

export const metadata = { title: "Proposta comercial" };

type Item = { id: string; description: string; billing_type: string; quantity: number; unit_price: number; discount: number; total: number };

function Section({ title, rows, suffix }: { title: string; rows: Item[]; suffix?: string }) {
  if (!rows.length) return null;
  return (
    <section className="mt-8 break-inside-avoid">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[var(--brand-orange)]">{title}</h2>
      <table className="w-full text-sm">
        <thead><tr className="border-b border-[#111111]/20 text-left"><th className="py-2 font-semibold">Serviço</th><th className="py-2 text-right font-semibold">Qtd.</th><th className="py-2 text-right font-semibold">Valor</th><th className="py-2 text-right font-semibold">Total</th></tr></thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i.id} className="border-b border-[#111111]/10">
              <td className="py-2">{i.description}{Number(i.discount) > 0 && <span className="block text-xs text-[#111111]/60">desconto de {formatCurrency(Number(i.discount))}</span>}</td>
              <td className="py-2 text-right">{Number(i.quantity).toLocaleString("pt-BR")}</td>
              <td className="py-2 text-right">{formatCurrency(Number(i.unit_price))}</td>
              <td className="py-2 text-right font-semibold">{formatCurrency(Number(i.total))}{suffix}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Versão do documento para o cliente: sem menus, pronta para imprimir ou salvar em PDF. */
export default async function PrintProposalPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("proposals.read");
  const { id } = await params;
  const supabase = await createClient();
  const { data: p } = await supabase.from("proposals").select("*, company:companies(legal_name, trade_name, cnpj, city, state), owner:profiles!proposals_owner_id_fkey(full_name, email)").eq("id", id).maybeSingle();
  if (!p) notFound();
  const brand = await getBranding();
  const { data: items } = await supabase.from("proposal_items").select("id, description, billing_type, quantity, unit_price, discount, total").eq("proposal_id", id).order("created_at");
  const c = p.company as unknown as { legal_name: string; trade_name: string | null; cnpj: string | null; city: string | null; state: string | null } | null;
  const owner = p.owner as unknown as { full_name: string; email: string | null } | null;
  const monthly = (items ?? []).filter((i) => i.billing_type === "mensal");
  const once = (items ?? []).filter((i) => i.billing_type !== "mensal");
  const mrr = Number(p.monthly_amount);
  const one = Number(p.one_time_amount);


  return (
    <main className="min-h-dvh bg-[#F2EFEA] px-4 py-8 text-[#111111] print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-3xl justify-end"><PrintButton /></div>
      <article className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:p-0 print:shadow-none sm:p-12">
        <header className="flex items-start justify-between gap-4 border-b-4 border-[var(--brand-orange)] pb-6">
          <BrandLogo height={36} priority />
          <div className="text-right text-sm">
            <p className="font-semibold">Proposta nº {p.number}</p>
            <p>{formatDate(p.created_at)}</p>
            {p.valid_until && <p className="text-[#111111]/70">Válida até {formatDate(p.valid_until)}</p>}
          </div>
        </header>
        <h1 className="mt-8 text-3xl font-semibold leading-tight">{p.title}</h1>
        {c && (
          <p className="mt-2 text-sm">
            Para <strong>{c.trade_name || c.legal_name}</strong>
            {c.trade_name && c.legal_name !== c.trade_name && <> · {c.legal_name}</>}
            {c.cnpj && <> · CNPJ {formatCnpj(c.cnpj)}</>}
            {c.city && <> · {c.city}{c.state ? `/${c.state}` : ""}</>}
          </p>
        )}
        <Section title="Serviços mensais (fee)" rows={monthly} suffix="/mês" />
        <Section title="Projetos (valor único)" rows={once} />
        {!items?.length && <p className="mt-8 text-sm text-[#111111]/60">Proposta sem itens.</p>}

        <section className="mt-8 grid gap-3 rounded-xl bg-[#111111] p-6 text-[#F2EFEA] sm:grid-cols-2 print:break-inside-avoid">
          {mrr > 0 && <div><p className="text-xs uppercase tracking-wide opacity-70">Investimento mensal</p><p className="text-2xl font-semibold">{formatCurrency(mrr)}<span className="text-base font-normal">/mês</span></p>{p.contract_months && <p className="text-xs opacity-70">por {p.contract_months} meses</p>}</div>}
          {one > 0 && <div><p className="text-xs uppercase tracking-wide opacity-70">Investimento único</p><p className="text-2xl font-semibold">{formatCurrency(one)}</p></div>}
          {p.contract_months && mrr > 0 && <div className="sm:col-span-2 border-t border-[#F2EFEA]/20 pt-3"><p className="text-xs uppercase tracking-wide opacity-70">Valor total do contrato</p><p className="text-xl font-semibold">{formatCurrency(mrr * p.contract_months + one)}</p></div>}
        </section>

        {p.conditions && (
          <section className="mt-8 break-inside-avoid">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[var(--brand-orange)]">Condições comerciais</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed">{p.conditions}</p>
          </section>
        )}
        <footer className="mt-12 border-t border-[#111111]/10 pt-4 text-xs text-[#111111]/70">
          {owner && <p>Responsável: <strong className="text-[#111111]">{owner.full_name}</strong>{owner.email ? ` · ${owner.email}` : ""}</p>}
          <p>{brand.name}</p>
        </footer>
      </article>
    </main>
  );
}
