"use client";
import { useActionState, useState } from "react";
import { saveBriefing } from "@/modules/operations/briefings";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { useFormRound } from "@/components/forms/use-form-round";
import { BRIEFING_SECTIONS, BRIEFING_STATUS } from "@/lib/validation/operations";
import type { FormState } from "@/lib/validation/form-state";

type Opt = { id: string; name: string };
export type BriefingValues = { id: string; title: string; company_id: string; project_id: string | null; owner_id: string | null; status: string; content: Record<string, string> };

export function BriefingForm({ briefing, companies, projects, members, preset }: {
  briefing?: BriefingValues; companies: Opt[]; projects: (Opt & { company_id: string })[]; members: Opt[]; preset?: { company?: string; project?: string; owner?: string };
}) {
  const [state, action] = useActionState<FormState, FormData>(saveBriefing, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, db: string | null | undefined) => (v ? v[k] ?? "" : db ?? "");
  const presetCompany = preset?.project ? projects.find((p) => p.id === preset.project)?.company_id : preset?.company;
  const [company, setCompany] = useState(val("companyId", briefing?.company_id ?? presetCompany));
  const round = useFormRound(state, (st) => setCompany(st.values ? st.values.companyId ?? "" : company));
  const own = projects.filter((p) => p.company_id === company);
  return (
    <form key={round} action={action} noValidate className="grid gap-6">
      {briefing && <input type="hidden" name="id" value={briefing.id} />}
      <FormFeedback state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field id="title" label="Título *" error={fe.title} hint="Ex.: Campanha Dia das Mães 2027"><Input id="title" name="title" defaultValue={val("title", briefing?.title)} aria-invalid={!!fe.title} maxLength={200} /></Field></div>
        <Field id="companyId" label="Cliente *" error={fe.companyId}>
          <NativeSelect id="companyId" name="companyId" value={company} onChange={(e) => setCompany(e.target.value)} aria-invalid={!!fe.companyId}>
            <option value="">Selecione…</option>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NativeSelect>
        </Field>
        <Field id="projectId" label="Projeto" error={fe.projectId}>
          <NativeSelect key={company} id="projectId" name="projectId" defaultValue={val("projectId", briefing?.project_id ?? preset?.project)} disabled={!own.length}>
            <option value="">Sem projeto</option>
            {own.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </NativeSelect>
        </Field>
        <Field id="ownerId" label="Responsável" error={fe.ownerId}>
          <NativeSelect id="ownerId" name="ownerId" defaultValue={val("ownerId", briefing?.owner_id ?? preset?.owner)}>
            <option value="">Sem responsável</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </NativeSelect>
        </Field>
        <Field id="status" label="Status *" error={fe.status}>
          <NativeSelect id="status" name="status" defaultValue={val("status", briefing?.status ?? "rascunho")}>
            {Object.entries(BRIEFING_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </NativeSelect>
        </Field>
      </div>
      {BRIEFING_SECTIONS.map((sec, i) => (
        <fieldset key={sec.step} className="grid gap-4 rounded-[var(--radius-control)] border border-border p-4">
          <legend className="px-1 text-sm font-semibold"><span className="text-primary">{i + 1}.</span> {sec.step}</legend>
          {sec.fields.map((f) => (
            <Field key={f.key} id={f.key} label={f.label} error={fe[f.key]} hint={f.hint || undefined}>
              <Textarea id={f.key} name={f.key} rows={3} maxLength={4000} defaultValue={val(f.key, briefing?.content[f.key])} aria-invalid={!!fe[f.key]} />
            </Field>
          ))}
        </fieldset>
      ))}
      <div><SubmitButton>{briefing ? "Salvar briefing" : "Criar briefing"}</SubmitButton></div>
    </form>
  );
}
