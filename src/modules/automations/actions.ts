"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ruleParamSchema } from "@/lib/validation/automations";
import { fieldErrorsFrom, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "@/modules/commercial/shared";

export async function saveRule(_: FormState, fd: FormData): Promise<FormState> {
  const g = await guard("automations.update");
  if (!g.ok) return g.state;
  const id = String(fd.get("id") ?? "");
  const supabase = await createClient();
  const { data: rule } = await supabase.from("automation_rules").select("rule_key, conditions").eq("id", id).maybeSingle();
  if (!rule) return { error: "Regra não encontrada." };
  const raw: Record<string, unknown> = Object.fromEntries([...fd.entries()].filter(([k]) => k !== "membros"));
  raw.membros = fd.getAll("membros").map(String);
  const parsed = ruleParamSchema(rule.rule_key ?? "").safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const { error } = await supabase.from("automation_rules")
    .update({ is_active: fd.get("isActive") === "on", conditions: { ...(rule.conditions as object), ...parsed.data } })
    .eq("id", id);
  if (error) return { error: dbErrorMessage(error, "Não foi possível salvar a regra.") };
  revalidatePath("/automations");
  return { ok: true, message: fd.get("isActive") === "on" ? "Regra ligada e salva." : "Regra desligada." };
}

export async function runNow(): Promise<FormState> {
  const g = await guard("automations.update");
  if (!g.ok) return g.state;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("run_automations", { p_force: true });
  if (error) return { error: dbErrorMessage(error, "Não foi possível executar as automações.") };
  const counts = Object.values(((data as { regras?: Record<string, number> })?.regras) ?? {}).reduce((a, n) => a + Number(n), 0);
  revalidatePath("/automations");
  revalidatePath("/tasks");
  revalidatePath("/notifications");
  return { ok: true, message: counts ? `Rodada concluída: ${counts} ação(ões) executada(s).` : "Rodada concluída: nada novo para fazer agora." };
}
