import Link from "next/link";
import { Building2, Contact, Search, UserPlus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { requireSession } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Busca" };
const KIND = {
  company: { label: "Empresa", icon: Building2, href: "/companies" },
  contact: { label: "Contato", icon: Contact, href: "/contacts" },
  lead: { label: "Lead", icon: UserPlus, href: "/leads" },
} as const;

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireSession();
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  let results: { kind: keyof typeof KIND; id: string; title: string; subtitle: string | null }[] = [];
  if (q.length >= 2) {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("global_search", { p_query: q });
    if (error) throw new Error(error.message);
    results = data ?? [];
  }
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <form role="search" className="flex gap-2" action="/search">
        <label htmlFor="q" className="sr-only">Termo de busca</label>
        <Input id="q" name="q" type="search" defaultValue={q} minLength={2} placeholder="Nome, empresa, CNPJ, e-mail ou telefone" />
        <Button type="submit"><Search aria-hidden /> Buscar</Button>
      </form>
      <Card>
        <CardContent className="p-2">
          {q.length < 2 ? (
            <EmptyState icon={Search} title="Digite pelo menos 2 caracteres" description="A busca considera apenas os registros que seu perfil pode visualizar." />
          ) : results.length === 0 ? (
            <EmptyState icon={Search} title={`Nenhum resultado para “${q}”`} />
          ) : (
            <ul className="divide-y divide-border">
              {results.map((r) => {
                const k = KIND[r.kind];
                const Icon = k.icon;
                return (
                  <li key={`${r.kind}-${r.id}`}>
                    <Link href={k.href} className="flex items-center gap-3 rounded-lg px-3 py-3 hover:bg-muted/50">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-brand-cream"><Icon className="size-4 text-brand-graphite" aria-hidden /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{r.title}</span>{r.subtitle && <span className="block truncate text-sm text-muted-foreground">{r.subtitle}</span>}</span>
                      <span className="text-xs font-medium text-brand-graphite">{k.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
