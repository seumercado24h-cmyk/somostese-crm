"use client";
import { useActionState } from "react";
import { setupOrganization } from "@/modules/auth/actions";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/forms/submit-button";
import type { FormState } from "@/lib/validation/form-state";

export function SetupForm() {
  const [state, action] = useActionState<FormState, FormData>(setupOrganization, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <form action={action} noValidate className="space-y-4">
      {state.error && <Alert type="error">{state.error}</Alert>}
      <Field id="organizationName" label="Nome da empresa" error={fe.organizationName}>
        <Input id="organizationName" name="organizationName" required defaultValue={v.organizationName ?? "SOMOSTESE"} aria-invalid={!!fe.organizationName} />
      </Field>
      <Field id="fullName" label="Seu nome completo" error={fe.fullName}>
        <Input id="fullName" name="fullName" autoComplete="name" required defaultValue={v.fullName} aria-invalid={!!fe.fullName} />
      </Field>
      <Field id="email" label="E-mail do administrador" error={fe.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={v.email} aria-invalid={!!fe.email} />
      </Field>
      <Field id="password" label="Senha" error={fe.password} hint="Mínimo de 10 caracteres, com maiúscula, minúscula e número.">
        <Input id="password" name="password" type="password" autoComplete="new-password" required aria-invalid={!!fe.password} />
      </Field>
      <Field id="confirm" label="Confirmar senha" error={fe.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required aria-invalid={!!fe.confirm} />
      </Field>
      <Field id="setupToken" label="Código de instalação" error={fe.setupToken} hint="Definido na variável SETUP_TOKEN do servidor.">
        <Input id="setupToken" name="setupToken" type="password" autoComplete="off" required aria-invalid={!!fe.setupToken} />
      </Field>
      <SubmitButton className="w-full" size="lg">Criar organização</SubmitButton>
    </form>
  );
}
