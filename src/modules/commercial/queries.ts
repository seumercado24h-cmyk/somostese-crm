import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Option = { id: string; name: string };

/** Colaboradores ativos (para responsável/vendedor). */
export const loadMembers = cache(async (): Promise<Option[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name");
  return (data ?? []).map((p) => ({ id: p.id, name: p.full_name }));
});

export const loadCompanyOptions = cache(async (): Promise<Option[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("companies").select("id, legal_name, trade_name").order("legal_name").limit(2000);
  return (data ?? []).map((c) => ({ id: c.id, name: c.trade_name ? `${c.trade_name} (${c.legal_name})` : c.legal_name }));
});

export const loadServiceOptions = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("services").select("id, name, billing_type, price, is_active").eq("is_active", true).order("name");
  return data ?? [];
});

export const loadStages = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("pipeline_stages").select("id, name, position, probability, is_won, is_lost").order("position");
  return data ?? [];
});

/** Nome de exibição da empresa. */
export function companyName(c: { legal_name: string; trade_name: string | null } | null | undefined) {
  if (!c) return "—";
  return c.trade_name || c.legal_name;
}

/** Escapa termos para filtros ilike do PostgREST. */
export function ilikeTerm(q: string) {
  return `%${q.replace(/[%_,()\\]/g, " ").trim()}%`;
}

export const loadContactOptions = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("contacts").select("id, full_name, company_id").order("full_name").limit(3000);
  return (data ?? []).map((c) => ({ id: c.id, name: c.full_name, company_id: c.company_id }));
});
