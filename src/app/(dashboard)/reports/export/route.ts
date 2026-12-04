import ExcelJS from "exceljs";
import { requireSession } from "@/lib/services/session";
import { loadReport, parseReportFilters, reportKpis, reportTables } from "@/modules/reports/data";

const csvCell = (v: string | number) => {
  const s = typeof v === "number" ? String(v).replace(".", ",") : v;
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(req: Request) {
  const s = await requireSession();
  if (!s.permissions.has("reports.export")) return new Response("Sem permissão para exportar relatórios.", { status: 403 });
  const url = new URL(req.url);
  const sp = Object.fromEntries(url.searchParams);
  const f = parseReportFilters(sp);
  const { cur } = await loadReport(f);
  const tables = reportTables(cur);
  const stamp = `${f.period.from}_a_${f.period.to}`;

  if (sp.formato === "csv") {
    const t = tables.find((x) => x.key === sp.tabela);
    if (!t) return new Response("Tabela inválida.", { status: 400 });
    // Ponto e vírgula + BOM: abre certo no Excel em português.
    const body = "﻿" + [t.columns, ...t.raw].map((r) => r.map(csvCell).join(";")).join("\r\n");
    return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="relatorio-${t.key}-${stamp}.csv"` } });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "CRM";
  const resumo = wb.addWorksheet("Resumo");
  resumo.addRow(["Período", `${f.period.from} a ${f.period.to}`]);
  resumo.addRow([]);
  resumo.addRow(["Indicador", "Valor"]).font = { bold: true };
  for (const [name, , raw] of reportKpis(cur)) resumo.addRow([name, raw]);
  resumo.columns = [{ width: 32 }, { width: 18 }];
  for (const t of tables) {
    const ws = wb.addWorksheet(t.title.slice(0, 31).replace(/[\\/?*[\]:]/g, " "));
    ws.addRow(t.columns).font = { bold: true };
    for (const r of t.raw) ws.addRow(r);
    ws.columns = t.columns.map((c, i) => ({ width: i ? Math.max(14, c.length + 2) : 32 }));
  }
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="relatorio-${stamp}.xlsx"`,
  } });
}
