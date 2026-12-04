"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signIn } from "@/modules/auth/actions";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/forms/submit-button";
import type { FormState } from "@/lib/validation/form-state";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action] = useActionState<FormState, FormData>(signIn, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate className="space-y-4">
      {notice && <Alert type="warning">{notice}</Alert>}
      {state.error && <Alert type="error">{state.error}</Alert>}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field id="email" label="E-mail" error={fe.email}>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required
          defaultValue={state.values?.email} aria-invalid={!!fe.email} aria-describedby={fe.email ? "email-error" : undefined} />
      </Field>
      <Field id="password" label="Senha" error={fe.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required
          aria-invalid={!!fe.password} aria-describedby={fe.password ? "password-error" : undefined} />
      </Field>
      <div className="flex justify-end">
        <Link href="/recuperar-senha" className="text-sm font-medium text-link hover:underline">Esqueci minha senha</Link>
      </div>
      <SubmitButton className="w-full" size="lg">Entrar</SubmitButton>
    </form>
  );
}
