"use client";
import { useActionState, useState } from "react";
import { cancelSale } from "@/modules/commercial/sales";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/forms/submit-button";
import type { FormState } from "@/lib/validation/form-state";

export function CancelSale({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<FormState, FormData>(cancelSale, {});
  if (state.ok) return <span className="text-xs text-muted-foreground">Cancelada</span>;
  if (!open) return <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>Cancelar</Button>;
  return (
    <form action={action} noValidate className="grid min-w-56 gap-1">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`r-${id}`} className="text-xs font-medium">Motivo do cancelamento</label>
      <Input id={`r-${id}`} name="reason" autoFocus className="h-9" aria-invalid={!!state.fieldErrors?.reason} />
      {(state.fieldErrors?.reason || state.error) && <p role="alert" className="text-xs text-destructive">{state.fieldErrors?.reason ?? state.error}</p>}
      <p className="text-xs text-muted-foreground">Contrato e fee mensal desta venda também serão cancelados.</p>
      <div className="flex gap-1"><SubmitButton size="sm" variant="destructive">Confirmar</SubmitButton><Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Voltar</Button></div>
    </form>
  );
}
