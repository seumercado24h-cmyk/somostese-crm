"use client";
import { useRef } from "react";
import { AlertDialog } from "radix-ui";
import { Button } from "./button";

/** Botão de envio que exige confirmação antes de operações críticas (ex.: exclusão). */
export function ConfirmSubmit({ title, description, confirmLabel = "Excluir", children, ariaLabel }: {
  title: string; description: string; confirmLabel?: string; children: React.ReactNode; ariaLabel: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger asChild>
        <button ref={ref} type="button" aria-label={ariaLabel} className="rounded-md p-2 text-brand-graphite hover:bg-muted hover:text-destructive">
          {children}
        </button>
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-brand-black/40" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-card)] bg-card p-6 shadow-[var(--shadow-card)]">
          <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm text-muted-foreground">{description}</AlertDialog.Description>
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialog.Cancel asChild><Button variant="outline">Cancelar</Button></AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button variant="destructive" onClick={() => ref.current?.closest("form")?.requestSubmit()}>{confirmLabel}</Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
