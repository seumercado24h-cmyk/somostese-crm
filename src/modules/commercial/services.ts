"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { serviceSchema } from "@/lib/validation/commercial";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/validation/form-state";
import { dbErrorMessage, guard } from "./shared";

export async function saveService(_: FormState, fd: FormData): Promise<FormState> {
  const id = String(fd.get("id") ?? "");
  const g = await guard(id ? "services.update" : "services.create");
  if (!g.ok) return g.state;
  const parsed = serviceSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values: formValues(fd) };
  const d = parsed.data;
  const row = { name: d.name, category: d.category, description: d.description, billing_type: d.billingType, price: d.price, cost: d.cost, is_active: d.isActive };
  const supabase = await createClient();
  const { error } = id ? await supabase.from("services").update(row).eq("id", id) : await supabase.from("services").insert(row);
  if (error) return { error: error.code === "23505" ? "Já existe um serviço com este nome." : dbErrorMessage(error, "Não foi possível salvar o serviço."), values: formValues(fd) };
  revalidatePath("/services");
  return { ok: true, message: id ? "Serviço atualizado." : "Serviço cadastrado." };
}
