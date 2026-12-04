"use client";
import { useActionState, useState } from "react";
import { saveCampaign } from "@/modules/operations/campaigns";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { useFormRound } from "@/components/forms/use-form-round";
import { CAMPAIGN_OBJECTIVES, CAMPAIGN_PLATFORMS, CAMPAIGN_STATUS } from "@/lib/validation/operations";
import type { FormState } from "@/lib/validation/form-state";

type Opt = { id: string; name: string };
export type CampaignValues = { id: string; name: string; company_id: string; project_id: string | null; platform: string; objective: string | null; status: string; budget: number | null; start_date: string | null; end_date: string | null };
const money = (n: number | null | undefined) => (n ? n.toFixed(2).replace(".", ",") : "");

export function CampaignForm({ campaign, companies, projects, preset }: { campaign?: CampaignValues; companies: Opt[]; projects: (Opt & { company_id: string })[]; preset?: { company?: string; project?: string } }) {
  const [state, action] = useActionState<FormState, FormData>(saveCampaign, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const val = (k: string, db: string | null | undefined) => (v ? v[k] ?? "" : db ?? "");
  const presetCompany = preset?.project ? projects.find((p) => p.id === preset.project)?.company_id : preset?.company;
  const [company, setCompany] = useState(val("companyId", campaign?.company_id ?? presetCompany));
  const round = useFormRound(state, (st) => setCompany(st.values ? st.values.companyId ?? "" : company));
  const own = projects.filter((p) => p.company_id === company);
  return (
    <form key={round} action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      {campaign && <input type="hidden" name="id" value={campaign.id} />}
      <div className="sm:col-span-2"><FormFeedback state={state} /></div>
      <div className="sm:col-span-2"><Field id="name" label="Nome da campanha *" error={fe.name}><Input id="name" name="name" defaultValue={val("name", campaign?.name)} aria-invalid={!!fe.name} maxLength={200} /></Field></div>
      <Field id="companyId" label="Cliente *" error={fe.companyId}>
        <NativeSelect id="companyId" name="companyId" value={company} onChange={(e) => setCompany(e.target.value)} aria-invalid={!!fe.companyId}>
          <option value="">Selecione…</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="projectId" label="Projeto" error={fe.projectId}>
        <NativeSelect key={company} id="projectId" name="projectId" defaultValue={val("projectId", campaign?.project_id ?? preset?.project)} disabled={!own.length}>
          <option value="">Sem projeto</option>
          {own.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </NativeSelect>
      </Field>
      <Field id="platform" label="Plataforma *" error={fe.platform}>
        <NativeSelect id="platform" name="platform" defaultValue={val("platform", campaign?.platform)} aria-invalid={!!fe.platform}>
          <option value="">Selecione…</option>
          {Object.entries(CAMPAIGN_PLATFORMS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field id="objective" label="Objetivo" error={fe.objective}>
        <NativeSelect id="objective" name="objective" defaultValue={val("objective", campaign?.objective)}>
          <option value="">Selecione…</option>
          {CAMPAIGN_OBJECTIVES.map((o) => <option key={o} value={o}>{o}</option>)}
          {campaign?.objective && !CAMPAIGN_OBJECTIVES.includes(campaign.objective as (typeof CAMPAIGN_OBJECTIVES)[number]) && <option value={campaign.objective}>{campaign.objective}</option>}
        </NativeSelect>
      </Field>
      <Field id="status" label="Status *" error={fe.status}>
        <NativeSelect id="status" name="status" defaultValue={val("status", campaign?.status ?? "planejada")}>
          {Object.entries(CAMPAIGN_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </NativeSelect>
      </Field>
      <Field id="budget" label="Verba de mídia (R$)" error={fe.budget} hint="Verba do cliente para anúncios, separada do fee da TESE"><Input id="budget" name="budget" inputMode="decimal" placeholder="0,00" defaultValue={val("budget", money(campaign?.budget))} aria-invalid={!!fe.budget} /></Field>
      <Field id="startDate" label="Início" error={fe.startDate}><Input id="startDate" name="startDate" type="date" defaultValue={val("startDate", campaign?.start_date)} /></Field>
      <Field id="endDate" label="Fim" error={fe.endDate}><Input id="endDate" name="endDate" type="date" defaultValue={val("endDate", campaign?.end_date)} aria-invalid={!!fe.endDate} /></Field>
      <div className="sm:col-span-2"><SubmitButton>{campaign ? "Salvar campanha" : "Criar campanha"}</SubmitButton></div>
    </form>
  );
}
