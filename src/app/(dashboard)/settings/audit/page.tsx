import { History } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Auditoria" };
const ACTIONS: Record<string, string> = { INSERT: "Criação", UPDATE: "Alteração", DELETE: "Exclusão" };
const PAGE = 50;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  await requirePermission("audit.read");
  const page = Math.max(1, Number((await searchParams).pagina) || 1);
  const supabase = await createClient();
  const [{ data: logs, error, count }, { data: people }] = await Promise.all([
    supabase.from("audit_logs").select("id, actor_id, table_name, record_id, action, created_at", { count: "exact" })
      .order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1),
    supabase.from("profiles").select("id, full_name"),
  ]);
  if (error) throw new Error(error.message);
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));

  return (
    <Card>
      <CardHeader><CardTitle>Registro de auditoria</CardTitle><CardDescription>Todas as criações, alterações e exclusões ficam registradas automaticamente pelo banco de dados.</CardDescription></CardHeader>
      <CardContent>
        {!logs?.length ? <EmptyState icon={History} title="Nenhum registro" /> : (
          <>
            <Table>
              <THead><TR className="hover:bg-transparent"><TH>Data</TH><TH>Usuário</TH><TH>Ação</TH><TH>Tabela</TH><TH>Registro</TH></TR></THead>
              <TBody>
                {logs.map((l) => (
                  <TR key={l.id}>
                    <TD className="whitespace-nowrap tabular-nums">{new Date(l.created_at).toLocaleString("pt-BR")}</TD>
                    <TD>{l.actor_id ? names.get(l.actor_id) ?? "Usuário removido" : "Sistema"}</TD>
                    <TD><Badge variant={l.action === "DELETE" ? "destructive" : l.action === "INSERT" ? "success" : "neutral"}>{ACTIONS[l.action]}</Badge></TD>
                    <TD className="font-mono text-xs">{l.table_name}</TD>
                    <TD className="max-w-40 truncate font-mono text-xs text-muted-foreground">{l.record_id}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <nav aria-label="Paginação" className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Página {page} de {pages}</span>
              <span className="flex gap-3">
                {page > 1 && <a className="font-medium text-link hover:underline" href={`?pagina=${page - 1}`}>Anterior</a>}
                {page < pages && <a className="font-medium text-link hover:underline" href={`?pagina=${page + 1}`}>Próxima</a>}
              </span>
            </nav>
          </>
        )}
      </CardContent>
    </Card>
  );
}
