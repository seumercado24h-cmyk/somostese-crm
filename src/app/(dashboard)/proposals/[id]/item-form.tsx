"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { addProposalItem } from "@/modules/commercial/proposals";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import type { FormState } from "@/lib/validation/form-state";

type Service = { id: string; name: string; billing_type: string; price: number | string };
const money = (n: number | string) => (Number(n) ? Number(n).toFixed(2).replace(".", ",") : "");

/** Adiciona item à proposta; escolher um serviço do catálogo preenche descrição, cobrança e preço. */
export function ProposalItemForm({ proposalId, services }: { proposalId: string; services: Service[] }) {
  const [state, action] = useActionState<FormState, FormData>(addProposalItem, {});
  const ref = useRef<HTMLFormElement>(null);
  const [desc, setDesc] = useState("");
  const [billing, setBilling] = useState("mensal");
  const [price, setPrice] = useState("");
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) { setDesc(""); setPrice(""); setBilling("mensal"); }
  }
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  const fe = state.fieldErrors ?? {};
  function pick(id: string) {
    const s = services.find((x) => x.id === id);
    if (!s) return;
    setDesc(s.name);
    setBilling(s.billing_type === "unico" ? "unico" : "mensal");
    setPrice(money(s.price));
  }
  return (
    <form ref={ref} action={action} noValidate className="grid gap-3 sm:grid-cols-6">
      <input type="hidden" name="proposalId" value={proposalId} />
      <div className="sm:col-span-6"><FormFeedback state={state} /></div>
      <div className="sm:col-span-2">
        <Field id="serviceId" label="Serviço do catálogo" error={fe.serviceId}>
          <NativeSelect id="serviceId" name="serviceId" defaultValue="" onChange={(e) => pick(e.target.value)}>
            <option value="">Item avulso</option>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </NativeSelect>
        </Field>
      </div>
      <div className="sm:col-span-4">
        <Field id="description" label="Descrição *" error={fe.description}>
          <Input id="description" name="description" value={desc} onChange={(e) => setDesc(e.target.value)} aria-invalid={!!fe.description} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field id="billingType" label="Cobrança" error={fe.billingType}>
          <NativeSelect id="billingType" name="billingType" value={billing} onChange={(e) => setBilling(e.target.value)}>
            <option value="mensal">Mensal (fee)</option>
            <option value="unico">Projeto (valor único)</option>
          </NativeSelect>
        </Field>
      </div>
      <Field id="quantity" label="Qtd." error={fe.quantity}><Input id="quantity" name="quantity" inputMode="decimal" defaultValue="1" aria-invalid={!!fe.quantity} /></Field>
      <Field id="unitPrice" label={billing === "mensal" ? "Valor/mês (R$)" : "Valor (R$)"} error={fe.unitPrice}><Input id="unitPrice" name="unitPrice" inputMode="decimal" placeholder="0,00" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={!!fe.unitPrice} /></Field>
      <Field id="discount" label="Desconto (R$)" error={fe.discount}><Input id="discount" name="discount" inputMode="decimal" placeholder="0,00" aria-invalid={!!fe.discount} /></Field>
      <div className="flex items-end"><SubmitButton className="w-full">Adicionar</SubmitButton></div>
    </form>
  );
}
