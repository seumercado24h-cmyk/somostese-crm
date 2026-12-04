"use client";
import { useActionState, useEffect, useRef } from "react";
import { saveService } from "@/modules/commercial/services";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { BILLING_TYPES, TESE_SERVICES } from "@/lib/validation/commercial";
import type { FormState } from "@/lib/validation/form-state";

export type ServiceValues = { id: string; name: string; category: string | null; description: string | null; billing_type: string; price: number; cost: number; is_active: boolean };

const money = (n: number | undefined) => (n ? n.toFixed(2).replace(".", ",") : "");

export function ServiceForm({ service, onDone }: { service?: ServiceValues; onDone?: () => void }) {
  const [state, action] = useActionState<FormState, FormData>(saveService, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) { if (!service) ref.current?.reset(); onDone?.(); } }, [state, service, onDone]);
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, db: string | null | undefined) => (v ? v[k] ?? "" : db ?? "");
  const p = service?.id ?? "new";
  return (
    <form ref={ref} action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      {service && <input type="hidden" name="id" value={service.id} />}
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <Field id={`${p}-name`} label="Nome do serviço *" error={fe.name} hint="Ex.: Presença, Performance, Direção, Growth, Audiovisual">
        <Input id={`${p}-name`} name="name" list="tese-services" defaultValue={val("name", service?.name)} aria-invalid={!!fe.name} />
        <datalist id="tese-services">{TESE_SERVICES.map((s) => <option key={s} value={s} />)}</datalist>
      </Field>
      <Field id={`${p}-category`} label="Categoria" error={fe.category} hint="Ex.: Redes sociais, Tráfego pago, Produção">
        <Input id={`${p}-category`} name="category" defaultValue={val("category", service?.category)} />
      </Field>
      <Field id={`${p}-billingType`} label="Forma de cobrança *" error={fe.billingType}>
        <NativeSelect id={`${p}-billingType`} name="billingType" defaultValue={val("billingType", service?.billing_type ?? "mensal")}>
          {Object.entries(BILLING_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field id={`${p}-price`} label="Preço de referência (R$)" error={fe.price} hint="Usado como sugestão nas propostas; pode ser ajustado em cada uma.">
        <Input id={`${p}-price`} name="price" inputMode="decimal" placeholder="0,00" defaultValue={val("price", money(service?.price))} aria-invalid={!!fe.price} />
      </Field>
      <Field id={`${p}-cost`} label="Custo estimado (R$)" error={fe.cost} hint="Opcional. Ajuda a calcular margem.">
        <Input id={`${p}-cost`} name="cost" inputMode="decimal" placeholder="0,00" defaultValue={val("cost", money(service?.cost))} aria-invalid={!!fe.cost} />
      </Field>
      {service && (
        <Field id={`${p}-isActive`} label="Situação" error={fe.isActive}>
          <NativeSelect id={`${p}-isActive`} name="isActive" defaultValue={val("isActive", String(service.is_active))}>
            <option value="true">Ativo (aparece nas propostas)</option><option value="false">Inativo</option>
          </NativeSelect>
        </Field>
      )}
      <div className="sm:col-span-2"><Field id={`${p}-description`} label="O que está incluso" error={fe.description}><Textarea id={`${p}-description`} name="description" rows={3} defaultValue={val("description", service?.description)} placeholder="Entregas, frequência, limites…" /></Field></div>
      <div className="sm:col-span-2"><SubmitButton>{service ? "Salvar serviço" : "Cadastrar serviço"}</SubmitButton></div>
    </form>
  );
}
