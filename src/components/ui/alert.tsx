import * as React from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const styles = {
  error: { cls: "border-destructive/40 bg-destructive/5 text-foreground", icon: XCircle, iconCls: "text-destructive", label: "Erro" },
  success: { cls: "border-success/40 bg-success/5 text-foreground", icon: CheckCircle2, iconCls: "text-success", label: "Sucesso" },
  warning: { cls: "border-warning/50 bg-warning/10 text-foreground", icon: AlertTriangle, iconCls: "text-brand-black", label: "Atenção" },
  info: { cls: "border-border bg-muted/60 text-foreground", icon: Info, iconCls: "text-info", label: "Informação" },
} as const;

/** Erro sempre com ícone e texto, para não ser confundido com o laranja da marca (7.2). */
export function Alert({ type = "info", title, children, className }: { type?: keyof typeof styles; title?: string; children?: React.ReactNode; className?: string }) {
  const s = styles[type];
  const Icon = s.icon;
  return (
    <div role={type === "error" ? "alert" : "status"} className={cn("flex gap-3 rounded-[var(--radius-control)] border p-3 text-sm", s.cls, className)}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", s.iconCls)} aria-hidden />
      <div className="space-y-0.5">
        <p className="font-semibold">{title ?? s.label}</p>
        {children && <div className="text-muted-foreground">{children}</div>}
      </div>
    </div>
  );
}
