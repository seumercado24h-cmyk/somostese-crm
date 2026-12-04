"use client";
import { useState } from "react";
import { Pencil, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BILLING_TYPES } from "@/lib/validation/commercial";
import { formatCurrency } from "@/lib/formatting";
import { ServiceForm, type ServiceValues } from "./service-form";

export function ServicesList({ services, canUpdate }: { services: ServiceValues[]; canUpdate: boolean }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <ul className="divide-y divide-border">
      {services.map((s) => (
        <li key={s.id} className="py-4">
          {editing === s.id ? (
            <div className="rounded-[var(--radius-control)] border border-border p-4">
              <div className="mb-3 flex items-center justify-between"><p className="font-semibold">Editar {s.name}</p><Button size="icon" variant="ghost" aria-label="Fechar edição" onClick={() => setEditing(null)}><X /></Button></div>
              <ServiceForm service={s} onDone={() => setEditing(null)} />
            </div>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-semibold">{s.name}{s.category && <span className="text-sm font-normal text-muted-foreground">{s.category}</span>}{!s.is_active && <Badge variant="outline">Inativo</Badge>}</p>
                {s.description && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{s.description}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <div className="text-right">
                  <p className="font-semibold tabular-nums">{s.price > 0 ? formatCurrency(s.price) : "Preço a definir"}{s.billing_type === "mensal" && s.price > 0 ? "/mês" : s.billing_type === "hora" && s.price > 0 ? "/hora" : ""}</p>
                  <p className="text-xs text-muted-foreground">{BILLING_TYPES[s.billing_type as keyof typeof BILLING_TYPES]}{s.cost > 0 ? ` · custo ${formatCurrency(s.cost)}` : ""}</p>
                </div>
                {canUpdate && <Button size="sm" variant="ghost" onClick={() => setEditing(s.id)}><Pencil aria-hidden />Editar</Button>}
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
