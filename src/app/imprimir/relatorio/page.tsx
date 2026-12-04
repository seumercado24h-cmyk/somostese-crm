import { BrandLogo } from "@/components/brand/brand-logo";
import { requirePermission } from "@/lib/services/session";
import { formatDate } from "@/lib/formatting";
import { loadReport, parseReportFilters, reportKpis, reportTables } from "@/modules/reports/data";
import { PrintButton } from "../proposta/[id]/print-button";

export const metadata = { title: "Relatório" };

/** Relatório pronto para imprimir ou salvar em PDF. */
export default async function PrintReportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission("reports.export");
  const f = parseReportFilters(await searchParams);
  const { cur } = await loadReport(f);
  const tables = reportTables(cur).filter((t) => t.rows.length);
  return (
    <main className="min-h-dvh bg-[#F2EFEA] px-4 py-8 text-[#111111] print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-4xl justify-end"><PrintButton /></div>
      <article className="mx-auto max-w-4xl rounded-2xl bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-4 border-b-4 border-[var(--brand-orange)] pb-5">
          <BrandLogo height={32} priority />
          <div className="text-right text-sm"><p className="font-semibold">Relatório gerencial</p><p>{formatDate(f.period.from)} a {formatDate(f.period.to)}</p></div>
        </header>
        <section className="mt-6 grid grid-cols-4 gap-2 print:break-inside-avoid">
          {reportKpis(cur).map(([name, value]) => (
            <div key={name} className="rounded-lg border border-[#111111]/10 p-3"><p className="text-[11px] text-[#111111]/60">{name}</p><p className="font-semibold tabular-nums">{value}</p></div>
          ))}
        </section>
        {tables.map((t) => (
          <section key={t.key} className="mt-7 break-inside-avoid">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[var(--brand-orange)]">{t.title}</h2>
            <table className="w-full text-xs">
              <thead><tr className="border-b border-[#111111]/20 text-left">{t.columns.map((c, i) => <th key={c} className={`py-1.5 font-semibold ${i ? "text-right" : ""}`}>{c}</th>)}</tr></thead>
              <tbody>{t.rows.map((r, i) => <tr key={i} className="border-b border-[#111111]/10">{r.map((c, j) => <td key={j} className={`py-1.5 ${j ? "text-right tabular-nums" : ""}`}>{c}</td>)}</tr>)}</tbody>
            </table>
          </section>
        ))}
      </article>
    </main>
  );
}
