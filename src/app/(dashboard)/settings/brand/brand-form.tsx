"use client";
import { useActionState, useState } from "react";
import { saveBranding } from "@/modules/settings/branding";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormFeedback } from "@/components/forms/form-feedback";
import { primaryProblem, shade, sidebarProblem } from "@/lib/branding/colors";
import type { Branding } from "@/lib/branding/types";
import type { FormState } from "@/lib/validation/form-state";

const DEFAULT_PRIMARY = "#e94b2b";
const DEFAULT_SIDEBAR = "#111111";

function ColorField({ id, label, value, onChange, error, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string }) {
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className="flex gap-2">
        <input type="color" aria-label={`${label}: seletor`} value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} className="h-11 w-14 cursor-pointer rounded-[var(--radius-control)] border border-input bg-card p-1" />
        <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} maxLength={7} className="font-mono uppercase" aria-invalid={!!error} />
      </div>
    </Field>
  );
}

function LogoField({ id, label, hint, current, dark }: { id: string; label: string; hint: string; current: string | null; dark?: boolean }) {
  const [preview, setPreview] = useState<string | null>(null);
  const shown = preview ?? current;
  return (
    <div className="grid gap-2">
      <Field id={id} label={label} hint={hint}>
        <Input id={id} name={id} type="file" accept="image/png,image/jpeg,image/webp" className="file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1 file:text-sm"
          onChange={(e) => { const f = e.target.files?.[0]; setPreview(f ? URL.createObjectURL(f) : null); }} />
      </Field>
      {shown && (
        <div className="flex items-center justify-between gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shown} alt="" className={`h-14 max-w-[220px] rounded-[var(--radius-control)] object-contain p-2 ${dark ? "bg-brand-black" : "border border-border bg-card"}`} />
          {current && !preview && <label className="flex items-center gap-2 text-xs"><input type="checkbox" name={`${id}Remove`} className="size-4" />Remover</label>}
        </div>
      )}
    </div>
  );
}

export function BrandForm({ branding }: { branding: Branding }) {
  const [state, action] = useActionState<FormState, FormData>(saveBranding, {});
  const fe = state.fieldErrors ?? {};
  const [useColors, setUseColors] = useState(!!branding.primaryColor);
  const [primary, setPrimary] = useState(branding.primaryColor ?? DEFAULT_PRIMARY);
  const [sidebar, setSidebar] = useState(branding.sidebarColor ?? DEFAULT_SIDEBAR);
  const pErr = useColors ? primaryProblem(primary) : null;
  const sErr = useColors ? sidebarProblem(sidebar) : null;
  const okP = useColors && !pErr ? primary : DEFAULT_PRIMARY;
  const okS = useColors && !sErr ? sidebar : DEFAULT_SIDEBAR;

  return (
    <form action={action} noValidate className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="grid gap-5">
        <FormFeedback state={state} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="productName" label="Nome do sistema" error={fe.productName} hint="Aparece na aba do navegador e no app instalado. Vazio = padrão.">
            <Input id="productName" name="productName" defaultValue={state.values?.productName ?? (branding.isDefault ? "" : branding.productName)} placeholder="Ex.: Agência X CRM" maxLength={60} />
          </Field>
          <Field id="shortName" label="Nome curto (ícone do celular)" error={fe.shortName}>
            <Input id="shortName" name="shortName" defaultValue={state.values?.shortName ?? (branding.isDefault || branding.shortName === branding.productName.slice(0, 30) ? "" : branding.shortName)} placeholder="Ex.: X CRM" maxLength={30} />
          </Field>
        </div>

        <fieldset className="grid gap-4 rounded-[var(--radius-control)] border border-border p-4">
          <legend className="px-1 text-sm font-semibold">Cores</legend>
          {/* Campos ocultos: o reset do formulário após um envio não apaga o que está na tela. */}
          <input type="hidden" name="useColors" value={useColors ? "on" : ""} />
          <input type="hidden" name="primaryColor" value={primary} />
          <input type="hidden" name="sidebarColor" value={sidebar} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={useColors} onChange={(e) => setUseColors(e.target.checked)} className="size-4" />Usar cores próprias</label>
          {useColors && (
            <div className="grid gap-4 sm:grid-cols-2">
              <ColorField id="primaryColor" label="Cor principal" value={primary} onChange={setPrimary} error={fe.primaryColor ?? pErr ?? undefined} hint="Botões, destaques e gráficos" />
              <ColorField id="sidebarColor" label="Cor do menu lateral" value={sidebar} onChange={setSidebar} error={fe.sidebarColor ?? sErr ?? undefined} hint="Use um tom escuro" />
            </div>
          )}
        </fieldset>

        <fieldset className="grid gap-4 rounded-[var(--radius-control)] border border-border p-4">
          <legend className="px-1 text-sm font-semibold">Logos</legend>
          <p className="text-sm text-muted-foreground">PNG, JPG ou WebP com fundo transparente, até 1 MB cada.</p>
          {fe.logo && <p className="text-xs text-destructive">Logo: {fe.logo}</p>}
          {fe.logoNegative && <p className="text-xs text-destructive">Logo negativo: {fe.logoNegative}</p>}
          {fe.symbol && <p className="text-xs text-destructive">Símbolo: {fe.symbol}</p>}
          <LogoField id="logo" label="Logo para fundo claro" hint="Login, propostas impressas, cabeçalho no celular" current={branding.isDefault ? null : branding.logoUrl} />
          <LogoField id="logoNegative" label="Logo para fundo escuro" hint="Menu lateral. Sem ele, usamos o logo para fundo claro." current={branding.isDefault ? null : branding.logoNegativeUrl} dark />
          <LogoField id="symbol" label="Símbolo quadrado" hint="Menu recolhido, ícone do app e da aba" current={branding.isDefault ? null : branding.symbolUrl} />
        </fieldset>
        <div><SubmitButton>Salvar marca</SubmitButton></div>
      </div>

      <aside aria-label="Prévia" className="h-fit overflow-hidden rounded-[var(--radius-card)] border border-border">
        <p className="bg-muted px-3 py-2 text-xs font-semibold">Prévia</p>
        <div className="flex">
          <div className="w-28 space-y-2 p-3" style={{ background: okS }}>
            <div className="h-2 w-14 rounded bg-[#f2efea]/80" />
            <div className="h-2 w-16 rounded" style={{ background: okP }} />
            <div className="h-2 w-12 rounded bg-[#f2efea]/40" />
            <div className="h-2 w-14 rounded bg-[#f2efea]/40" />
          </div>
          <div className="flex-1 space-y-3 bg-[#f2efea] p-3">
            <div className="h-2 w-24 rounded bg-[#111111]/70" />
            <div className="rounded-md px-3 py-1.5 text-center text-xs font-semibold text-white" style={{ background: `linear-gradient(135deg, ${shade(okP, 0.18)} 0%, ${okP} 100%)` }}>Botão</div>
            <p className="text-xs font-medium" style={{ color: shade(okP, -0.18) }}>Link de exemplo</p>
          </div>
        </div>
      </aside>
    </form>
  );
}
