"use client";
import Link from "next/link";
import { useActionState } from "react";
import { updatePassword } from "@/modules/auth/actions";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/forms/submit-button";
import type { FormState } from "@/lib/validation/form-state";

export default function ResetPasswordPage() {
  const [state, action] = useActionState<FormState, FormData>(updatePassword, {});
  const fe = state.fieldErrors ?? {};
  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-semibold">Nova senha</h1>
      <p className="mb-6 mt-1 text-sm text-muted-foreground">Mínimo de 10 caracteres, com maiúscula, minúscula e número.</p>
      {state.ok ? (
        <div className="space-y-4">
          <Alert type="success">{state.message}</Alert>
          <Link href="/dashboard" className="block text-center text-sm font-medium text-link hover:underline">Ir para o Dashboard</Link>
        </div>
      ) : (
        <form action={action} noValidate className="space-y-4">
          {state.error && <Alert type="error">{state.error}</Alert>}
          <Field id="password" label="Nova senha" error={fe.password}>
            <Input id="password" name="password" type="password" autoComplete="new-password" required aria-invalid={!!fe.password} />
          </Field>
          <Field id="confirm" label="Confirmar senha" error={fe.confirm}>
            <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required aria-invalid={!!fe.confirm} />
          </Field>
          <SubmitButton className="w-full" size="lg">Salvar nova senha</SubmitButton>
        </form>
      )}
    </Card>
  );
}
