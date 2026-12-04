import { Sparkles } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { companyName } from "@/modules/commercial/queries";
import { fmtLocal } from "@/modules/operations/queries";
import { AI_KINDS, aiConfigured, type AiKind } from "@/modules/ai/context";
import { resolvePeriod } from "@/lib/dates/period";
import { AiForm } from "./ai-form";
import { AiText } from "./ai-text";

export const metadata = { title: "Inteligência artificial" };
// A análise pode levar alguns segundos.
export const maxDuration = 60;

export default async function AiPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission("ai.use");
  const sp = await searchParams;
  const configured = aiConfigured();
  const supabase = await createClient();
  const [companies, opps, convs, tickets, history] = await Promise.all([
    supabase.from("companies").select("id, legal_name, trade_name").in("status", ["cliente", "prospect"]).order("legal_name").limit(500),
    supabase.from("opportunities").select("id, title").eq("status", "aberta").order("created_at", { ascending: false }).limit(200),
    supabase.from("conversations").select("id, protocol, subject").order("created_at", { ascending: false }).limit(100),
    supabase.from("tickets").select("id, protocol, subject").order("opened_at", { ascending: false }).limit(100),
    supabase.from("ai_requests").select("id, kind, entity_label, status, output, error, created_at").order("created_at", { ascending: false }).limit(10),
  ]);
  const period = resolvePeriod({ periodo: "month" });
  const options = {
    cliente: (companies.data ?? []).map((c) => ({ id: c.id, name: companyName(c) })),
    oportunidade: (opps.data ?? []).map((o) => ({ id: o.id, name: o.title })),
    atendimento: (convs.data ?? []).map((c) => ({ id: c.id, name: `${c.protocol} · ${c.subject ?? "Atendimento"}` })),
    ticket: (tickets.data ?? []).map((t) => ({ id: t.id, name: `${t.protocol} · ${t.subject}` })),
  };
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

  return (
    <div className="mx-auto grid max-w-5xl gap-5">
      <PageHeader title="Inteligência artificial" description="Resumos, riscos, oportunidades e sugestões de resposta feitos com os dados do CRM que você tem permissão para ver." />
      {!configured && (
        <div role="status" className="rounded-[var(--radius-card)] border border-warning/50 bg-warning/10 p-4 text-sm">
          <p className="font-semibold">IA não configurada</p>
          <p className="mt-1 text-muted-foreground">Falta a chave da API do Claude (<code>ANTHROPIC_API_KEY</code>) nas variáveis de ambiente da Vercel. Enquanto isso, nenhuma análise é feita.</p>
        </div>
      )}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Sparkles className="size-5 text-primary" aria-hidden />Nova análise</CardTitle>
          <CardDescription>Só o necessário vai para a IA: telefones, e-mails e documentos ficam de fora. Cada análise fica registrada.</CardDescription></CardHeader>
        <CardContent><AiForm options={options} initial={{ kind: one(sp.tipo), id: one(sp.id) }} period={{ from: period.from, to: period.to }} disabled={!configured} /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Suas últimas análises</CardTitle></CardHeader>
        <CardContent className="grid gap-2">
          {!history.data?.length && <p className="text-sm text-muted-foreground">Nenhuma análise ainda.</p>}
          {history.data?.map((h) => (
            <details key={h.id} className="rounded-[var(--radius-control)] border border-border p-3">
              <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{AI_KINDS[h.kind as AiKind]?.label ?? h.kind}</span>
                <span className="text-muted-foreground">· {h.entity_label} · {fmtLocal(h.created_at)}</span>
                {h.status === "falha" && <Badge variant="destructive">Falha</Badge>}
              </summary>
              <div className="mt-3">{h.output ? <AiText text={h.output} /> : <p className="text-sm text-destructive">{h.error}</p>}</div>
            </details>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
