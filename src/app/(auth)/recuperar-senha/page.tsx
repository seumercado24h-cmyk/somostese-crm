"use client";
import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset } from "@/modules/auth/actions";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/forms/submit-button";
import type { FormState } from "@/lib/validation/form-state";

export default function RecoverPage() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, {});
  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-semibold">Recuperar senha</h1>
      <p className="mb-6 mt-1 text-sm text-muted-foreground">Enviaremos um link para você criar uma nova senha.</p>
      <form action={action} noValidate className="space-y-4">
        {state.error && <Alert type="error">{state.error}</Alert>}
        {state.ok && <Alert type="success">{state.message}</Alert>}
        <Field id="email" label="E-mail" error={state.fieldErrors?.email}>
          <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} aria-invalid={!!state.fieldErrors?.email} />
        </Field>
        <SubmitButton className="w-full" size="lg">Enviar link</SubmitButton>
        <p className="text-center text-sm"><Link href="/login" className="font-medium text-link hover:underline">Voltar para o login</Link></p>
      </form>
    </Card>
  );
}
