"use client";
import { useActionState } from "react";
import Link from "next/link";
import { saveCompany } from "@/modules/commercial/companies";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { COMPANY_SIZES, COMPANY_STATUS, LEAD_SOURCES } from "@/lib/validation/commercial";
import { UFS, formatCep, formatCnpj } from "@/lib/validation/br";
import type { FormState } from "@/lib/validation/form-state";

export type CompanyFormValues = {
  id?: string;
  legal_name?: string; trade_name?: string | null; cnpj?: string | null; state_registration?: string | null;
  segment?: string | null; size?: string | null; status?: string; classification?: string | null;
  account_owner_id?: string | null; source?: string | null; website?: string | null; instagram?: string | null;
  zip?: string | null; street?: string | null; number?: string | null; district?: string | null; city?: string | null; state?: string | null;
  notes?: string | null;
};

export function CompanyForm({ company, members, currentUserId }: { company?: CompanyFormValues; members: { id: string; name: string }[]; currentUserId: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveCompany, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, dbValue: string | null | undefined) => (v ? v[k] ?? "" : dbValue ?? "");
  const cancelHref = company?.id ? `/companies/${company.id}` : "/companies";

  return (
    <form action={action} noValidate className="grid gap-6">
      {company?.id && <input type="hidden" name="id" value={company.id} />}
      <FormFeedback state={state} />
      <Card>
        <CardHeader><CardTitle>Dados da empresa</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field id="legalName" label="Razão social ou nome *" error={fe.legalName}>
            <Input id="legalName" name="legalName" required defaultValue={val("legalName", company?.legal_name)} aria-invalid={!!fe.legalName} autoFocus={!company?.id} />
          </Field>
          <Field id="tradeName" label="Nome fantasia" error={fe.tradeName}>
            <Input id="tradeName" name="tradeName" defaultValue={val("tradeName", company?.trade_name)} />
          </Field>
          <Field id="cnpj" label="CNPJ" error={fe.cnpj} hint="Opcional. Conferimos os dígitos verificadores.">
            <Input id="cnpj" name="cnpj" inputMode="numeric" placeholder="00.000.000/0000-00" defaultValue={val("cnpj", formatCnpj(company?.cnpj))} aria-invalid={!!fe.cnpj} />
          </Field>
          <Field id="stateRegistration" label="Inscrição estadual" error={fe.stateRegistration}>
            <Input id="stateRegistration" name="stateRegistration" defaultValue={val("stateRegistration", company?.state_registration)} />
          </Field>
          <Field id="segment" label="Segmento" error={fe.segment} hint="Ex.: Saúde, Varejo, Imobiliário, Educação">
            <Input id="segment" name="segment" defaultValue={val("segment", company?.segment)} />
          </Field>
          <Field id="size" label="Porte" error={fe.size}>
            <NativeSelect id="size" name="size" defaultValue={val("size", company?.size)}>
              <option value="">Não informado</option>
              {Object.entries(COMPANY_SIZES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </NativeSelect>
          </Field>
          <Field id="website" label="Site" error={fe.website}>
            <Input id="website" name="website" placeholder="https://" defaultValue={val("website", company?.website)} />
          </Field>
          <Field id="instagram" label="Instagram" error={fe.instagram}>
            <Input id="instagram" name="instagram" placeholder="@perfil" defaultValue={val("instagram", company?.instagram)} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Relacionamento comercial</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field id="status" label="Status *" error={fe.status}>
            <NativeSelect id="status" name="status" defaultValue={val("status", company?.status ?? "prospect")}>
              {Object.entries(COMPANY_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </NativeSelect>
          </Field>
          <Field id="accountOwnerId" label="Responsável pela conta" error={fe.accountOwnerId}>
            <NativeSelect id="accountOwnerId" name="accountOwnerId" defaultValue={val("accountOwnerId", company?.id ? company.account_owner_id : currentUserId)}>
              <option value="">Sem responsável</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </NativeSelect>
          </Field>
          <Field id="source" label="Origem" error={fe.source}>
            <Input id="source" name="source" list="sources" defaultValue={val("source", company?.source)} />
            <datalist id="sources">{LEAD_SOURCES.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field id="classification" label="Classificação" error={fe.classification} hint="A = maior potencial de receita">
            <NativeSelect id="classification" name="classification" defaultValue={val("classification", company?.classification)}>
              <option value="">Sem classificação</option>
              <option value="A">A</option><option value="B">B</option><option value="C">C</option>
            </NativeSelect>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Endereço</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-6">
          <div className="sm:col-span-2"><Field id="zip" label="CEP" error={fe.zip}><Input id="zip" name="zip" inputMode="numeric" placeholder="00000-000" defaultValue={val("zip", formatCep(company?.zip))} aria-invalid={!!fe.zip} /></Field></div>
          <div className="sm:col-span-4"><Field id="street" label="Rua / avenida" error={fe.street}><Input id="street" name="street" defaultValue={val("street", company?.street)} /></Field></div>
          <div className="sm:col-span-1"><Field id="number" label="Número" error={fe.number}><Input id="number" name="number" defaultValue={val("number", company?.number)} /></Field></div>
          <div className="sm:col-span-2"><Field id="district" label="Bairro" error={fe.district}><Input id="district" name="district" defaultValue={val("district", company?.district)} /></Field></div>
          <div className="sm:col-span-2"><Field id="city" label="Cidade" error={fe.city}><Input id="city" name="city" defaultValue={val("city", company?.city)} /></Field></div>
          <div className="sm:col-span-1"><Field id="state" label="UF" error={fe.state}>
            <NativeSelect id="state" name="state" defaultValue={val("state", company?.state)}>
              <option value="">—</option>
              {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
            </NativeSelect>
          </Field></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Observações</CardTitle></CardHeader>
        <CardContent>
          <Field id="notes" label="Anotações internas" error={fe.notes}>
            <Textarea id="notes" name="notes" rows={4} defaultValue={val("notes", company?.notes)} placeholder="Contexto do negócio, objetivos, histórico relevante…" />
          </Field>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <SubmitButton>{company?.id ? "Salvar alterações" : "Cadastrar empresa"}</SubmitButton>
        <Button variant="outline" asChild><Link href={cancelHref}>Cancelar</Link></Button>
      </div>
    </form>
  );
}
