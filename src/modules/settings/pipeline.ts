"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/services/session";
import { dbErrorMessage } from "@/modules/commercial/shared";
import type { FormState } from "@/lib/validation/form-state";

const stageSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome").max(60, "Até 60 caracteres"),
  probability: z.coerce.number({ message: "Informe de 0 a 100" }).int("Use número inteiro").min(0, "Mínimo 0").max(100, "Máximo 100"),
});

function done() {
  revalidatePath("/settings/pipeline");
  revalidatePath("/opportunities");
}

export async function addStage(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!s.permissions.has("pipeline.create")) return { error: "Você não tem permissão para editar o funil." };
  const parsed = stageSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_pipeline_stage", { p_name: parsed.data.name, p_probability: parsed.data.probability });
  if (error) return { error: dbErrorMessage(error, "Não foi possível criar a etapa.") };
  done();
  return { ok: true, message: "Etapa criada." };
}

export async function updateStage(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!s.permissions.has("pipeline.update")) return { error: "Você não tem permissão para editar o funil." };
  const id = String(fd.get("id") ?? "");
  const parsed = stageSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const supabase = await createClient();
  const { data: st } = await supabase.from("pipeline_stages").select("is_won, is_lost").eq("id", id).maybeSingle();
  if (!st) return { error: "Etapa não encontrada." };
  // Ganho e perda têm probabilidade fixa (100 e 0).
  const probability = st.is_won ? 100 : st.is_lost ? 0 : parsed.data.probability;
  const { error } = await supabase.from("pipeline_stages").update({ name: parsed.data.name, probability }).eq("id", id);
  if (error) return { error: dbErrorMessage(error, "Não foi possível salvar.") };
  if (!st.is_won && !st.is_lost) await supabase.from("opportunities").update({ probability }).eq("stage_id", id).eq("status", "aberta");
  done();
  return { ok: true, message: "Etapa salva." };
}

export async function moveStage(fd: FormData) {
  const s = await requireSession();
  if (!s.permissions.has("pipeline.update")) return;
  const supabase = await createClient();
  await supabase.rpc("move_pipeline_stage", { p_stage: String(fd.get("id") ?? ""), p_direction: Number(fd.get("dir")) < 0 ? -1 : 1 });
  done();
}

export async function deleteStage(fd: FormData) {
  const s = await requireSession();
  if (!s.permissions.has("pipeline.delete")) return;
  const supabase = await createClient();
  const id = String(fd.get("id") ?? "");
  const { count: open } = await supabase.from("pipeline_stages").select("id", { count: "exact", head: true }).eq("is_won", false).eq("is_lost", false);
  if ((open ?? 0) <= 1) return;
  await supabase.from("pipeline_stages").delete().eq("id", id).eq("is_won", false).eq("is_lost", false);
  done();
}
