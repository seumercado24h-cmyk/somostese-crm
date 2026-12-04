"use client";
import { useActionState, useRef, useEffect } from "react";
import { createMember, createTeam, updateMember } from "@/modules/users/actions";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { ROLE_LABELS } from "@/lib/permissions";
import type { FormState } from "@/lib/validation/form-state";

type Team = { id: string; name: string };

export function CreateMemberForm({ teams }: { teams: Team[] }) {
  const [state, action] = useActionState<FormState, FormData>(createMember, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <form ref={ref} action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <Field id="fullName" label="Nome completo" error={fe.fullName}><Input id="fullName" name="fullName" required defaultValue={v.fullName} aria-invalid={!!fe.fullName} /></Field>
      <Field id="email" label="E-mail" error={fe.email}><Input id="email" name="email" type="email" required defaultValue={v.email} aria-invalid={!!fe.email} /></Field>
      <Field id="role" label="Perfil de acesso" error={fe.role}>
        <NativeSelect id="role" name="role" required defaultValue={v.role ?? ""} aria-invalid={!!fe.role}>
          <option value="" disabled>Selecione</option>
          {Object.entries(ROLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field id="teamId" label="Equipe (opcional)" error={fe.teamId}>
        <NativeSelect id="teamId" name="teamId" defaultValue={v.teamId ?? ""}>
          <option value="">Sem equipe</option>
          {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="jobTitle" label="Cargo (opcional)" error={fe.jobTitle}><Input id="jobTitle" name="jobTitle" defaultValue={v.jobTitle} /></Field>
      <Field id="password" label="Senha inicial" error={fe.password} hint="Mínimo de 10 caracteres, com maiúscula, minúscula e número.">
        <Input id="password" name="password" type="password" autoComplete="new-password" required aria-invalid={!!fe.password} />
      </Field>
      <div className="sm:col-span-2"><SubmitButton>Criar usuário</SubmitButton></div>
    </form>
  );
}

export function CreateTeamForm() {
  const [state, action] = useActionState<FormState, FormData>(createTeam, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1"><Field id="teamName" label="Nova equipe" error={state.fieldErrors?.name}><Input id="teamName" name="name" placeholder="Ex.: Comercial, Criação, Mídia" defaultValue={state.values?.name} aria-invalid={!!state.fieldErrors?.name} /></Field></div>
      <SubmitButton variant="outline">Adicionar equipe</SubmitButton>
      <div className="sm:hidden"><FormFeedback state={state} /></div>
      <div className="hidden sm:block">{state.error && <FormFeedback state={state} />}</div>
    </form>
  );
}

export function MemberRowForm({ member, teams, disabled }: { member: { id: string; role: string; teamId: string | null; isActive: boolean }; teams: Team[]; disabled: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(updateMember, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={member.id} />
      <label className="sr-only" htmlFor={`role-${member.id}`}>Perfil</label>
      <NativeSelect id={`role-${member.id}`} name="role" defaultValue={member.role} disabled={disabled} className="h-9 w-40 text-sm">
        {Object.entries(ROLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </NativeSelect>
      <label className="sr-only" htmlFor={`team-${member.id}`}>Equipe</label>
      <NativeSelect id={`team-${member.id}`} name="teamId" defaultValue={member.teamId ?? ""} disabled={disabled} className="h-9 w-36 text-sm">
        <option value="">Sem equipe</option>
        {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </NativeSelect>
      <label className="sr-only" htmlFor={`active-${member.id}`}>Status</label>
      <NativeSelect id={`active-${member.id}`} name="isActive" defaultValue={String(member.isActive)} disabled={disabled} className="h-9 w-28 text-sm">
        <option value="true">Ativo</option><option value="false">Inativo</option>
      </NativeSelect>
      {!disabled && <SubmitButton size="sm" variant="outline">Salvar</SubmitButton>}
      <div className="w-full"><FormFeedback state={state} /></div>
    </form>
  );
}
