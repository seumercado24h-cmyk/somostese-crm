"use client";
import { useActionState, useEffect, useState } from "react";
import { enrollMfa, verifyMfa } from "@/modules/auth/actions";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { SubmitButton } from "@/components/forms/submit-button";
import type { FormState } from "@/lib/validation/form-state";

export function MfaForm({ existingFactorId }: { existingFactorId?: string }) {
  const [state, action] = useActionState<FormState, FormData>(verifyMfa, {});
  const [enroll, setEnroll] = useState<{ factorId?: string; qr?: string; secret?: string; error?: string } | null>(null);

  useEffect(() => {
    if (!existingFactorId) enrollMfa().then(setEnroll).catch(() => setEnroll({ error: "Falha ao iniciar o cadastro." }));
  }, [existingFactorId]);

  const factorId = existingFactorId ?? enroll?.factorId;
  return (
    <div className="space-y-5">
      {!existingFactorId && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Escaneie o QR code com um aplicativo autenticador (Google Authenticator, Microsoft Authenticator, 1Password) e digite o código gerado.</p>
          {enroll?.error && <Alert type="error">{enroll.error}</Alert>}
          {!enroll && <Skeleton className="mx-auto size-48" />}
          {enroll?.qr && (
            <div className="flex flex-col items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={enroll.qr} alt="QR code para o aplicativo autenticador" className="size-48 rounded-lg border border-border bg-white p-2" />
              <code className="break-all text-xs text-muted-foreground">{enroll.secret}</code>
            </div>
          )}
        </div>
      )}
      <form action={action} noValidate className="space-y-4">
        {state.error && <Alert type="error">{state.error}</Alert>}
        <input type="hidden" name="factorId" value={factorId ?? ""} />
        <Field id="code" label="Código de 6 dígitos" error={state.fieldErrors?.code}>
          <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required aria-invalid={!!state.fieldErrors?.code} />
        </Field>
        <SubmitButton className="w-full" size="lg" disabled={!factorId}>Verificar</SubmitButton>
      </form>
    </div>
  );
}
