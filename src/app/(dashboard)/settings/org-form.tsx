"use client";
import { useActionState } from "react";
import { updateOrganization } from "@/modules/settings/actions";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import type { FormState } from "@/lib/validation/form-state";

export function OrgForm({ name, mfaRequired, canEdit }: { name: string; mfaRequired: boolean; canEdit: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(updateOrganization, {});
  return (
    <form action={action} noValidate className="space-y-4">
      <FormFeedback state={state} />
      <fieldset disabled={!canEdit} className="space-y-4">
        <Field id="name" label="Nome da organização" error={state.fieldErrors?.name}>
          <Input id="name" name="name" defaultValue={name} required aria-invalid={!!state.fieldErrors?.name} />
        </Field>
        <label className="flex items-start gap-3 rounded-[var(--radius-control)] border border-border p-3">
          <input type="checkbox" name="mfaRequired" defaultChecked={mfaRequired} className="mt-1 size-4 accent-[var(--brand-orange)]" />
          <span>
            <span className="block text-sm font-semibold">Exigir verificação em duas etapas (MFA) para administradores</span>
            <span className="block text-sm text-muted-foreground">Administradores precisarão cadastrar um aplicativo autenticador e informar o código a cada login.</span>
          </span>
        </label>
        {canEdit && <SubmitButton>Salvar alterações</SubmitButton>}
      </fieldset>
    </form>
  );
}
