"use client";
import { useActionState } from "react";
import { changeOwnPassword, updateOwnProfile } from "@/modules/users/actions";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import type { FormState } from "@/lib/validation/form-state";

export function ProfileForm({ profile }: { profile: { full_name: string; phone: string | null; job_title: string | null; email: string } }) {
  const [state, action] = useActionState<FormState, FormData>(updateOwnProfile, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <Field id="fullName" label="Nome completo" error={fe.fullName}><Input id="fullName" name="fullName" defaultValue={profile.full_name} required aria-invalid={!!fe.fullName} /></Field>
      <Field id="emailRo" label="E-mail" hint="Alterado somente pelo administrador."><Input id="emailRo" value={profile.email} readOnly disabled /></Field>
      <Field id="phone" label="Telefone" error={fe.phone}><Input id="phone" name="phone" type="tel" defaultValue={profile.phone ?? ""} aria-invalid={!!fe.phone} /></Field>
      <Field id="jobTitle" label="Cargo" error={fe.jobTitle}><Input id="jobTitle" name="jobTitle" defaultValue={profile.job_title ?? ""} /></Field>
      <div className="sm:col-span-2"><SubmitButton>Salvar perfil</SubmitButton></div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(changeOwnPassword, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate className="grid gap-4 sm:grid-cols-3">
      <div className="sm:col-span-3"><FormFeedback state={state} /></div>
      <Field id="current" label="Senha atual" error={fe.current}><Input id="current" name="current" type="password" autoComplete="current-password" aria-invalid={!!fe.current} /></Field>
      <Field id="password" label="Nova senha" error={fe.password}><Input id="password" name="password" type="password" autoComplete="new-password" aria-invalid={!!fe.password} /></Field>
      <Field id="confirm" label="Confirmar nova senha" error={fe.confirm}><Input id="confirm" name="confirm" type="password" autoComplete="new-password" aria-invalid={!!fe.confirm} /></Field>
      <div className="sm:col-span-3"><SubmitButton variant="secondary">Alterar senha</SubmitButton></div>
    </form>
  );
}
