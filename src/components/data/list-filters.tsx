import Link from "next/link";
import { Search } from "lucide-react";
import { Input, NativeSelect } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export type FilterSelect = { name: string; label: string; options: { value: string; label: string }[]; value?: string };

/** Barra de busca e filtros enviada por GET (funciona sem JavaScript e mantém a URL compartilhável). */
export function ListFilters({ action, q, placeholder, selects = [], clearHref, hidden = {}, hideSearch = false }: { action: string; q?: string; placeholder: string; selects?: FilterSelect[]; clearHref: string; hidden?: Record<string, string | undefined>; hideSearch?: boolean }) {
  const active = !!q || selects.some((s) => s.value);
  return (
    <form action={action} method="get" role="search" className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
      {Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      {!hideSearch && <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <label htmlFor="q" className="sr-only">Buscar</label>
        <Input id="q" name="q" defaultValue={q} placeholder={placeholder} className="pl-9" />
      </div>}
      {selects.map((s) => (
        <div key={s.name} className="lg:w-48">
          <label htmlFor={`f-${s.name}`} className="sr-only">{s.label}</label>
          <NativeSelect id={`f-${s.name}`} name={s.name} defaultValue={s.value ?? ""}>
            <option value="">{s.label}: todos</option>
            {s.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </NativeSelect>
        </div>
      ))}
      <div className="flex gap-2">
        <Button type="submit" variant="secondary">Filtrar</Button>
        {active && <Button variant="ghost" asChild><Link href={clearHref}>Limpar</Link></Button>}
      </div>
    </form>
  );
}

/** Paginação simples por página. */
export function Pager({ page, pageSize, total, hrefFor }: { page: number; pageSize: number; total: number; hrefFor: (p: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Paginação" className="mt-4 flex items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground">Página {page} de {pages} · {total} registro(s)</span>
      <div className="flex gap-2">
        {page > 1 ? <Button size="sm" variant="outline" asChild><Link href={hrefFor(page - 1)}>Anterior</Link></Button> : <Button size="sm" variant="outline" disabled>Anterior</Button>}
        {page < pages ? <Button size="sm" variant="outline" asChild><Link href={hrefFor(page + 1)}>Próxima</Link></Button> : <Button size="sm" variant="outline" disabled>Próxima</Button>}
      </div>
    </nav>
  );
}

/** Monta query string preservando filtros. */
export function buildHref(base: string, params: Record<string, string | number | undefined | null>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "" && !(k === "page" && Number(v) === 1)) sp.set(k, String(v));
  const s = sp.toString();
  return s ? `${base}?${s}` : base;
}

export function pageFrom(v: string | string[] | undefined) {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export function str(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
}
