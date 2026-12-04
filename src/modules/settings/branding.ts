"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/services/session";
import { HEX, primaryProblem, sidebarProblem } from "@/lib/branding/colors";
import type { FormState } from "@/lib/validation/form-state";

const SLOTS = { logo: "logoUrl", logoNegative: "logoNegativeUrl", symbol: "symbolUrl" } as const;
type Slot = keyof typeof SLOTS;
const MAX = 1024 * 1024;

/** Confere o tipo real do arquivo pelos primeiros bytes (não confia na extensão). */
function sniff(b: Uint8Array): { ext: string; type: string } | null {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: "png", type: "image/png" };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { ext: "webp", type: "image/webp" };
  return null;
}

export async function saveBranding(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!s.permissions.has("settings.update")) return { error: "Você não tem permissão para alterar a marca." };
  const values: Record<string, string> = {};
  fd.forEach((v, k) => { if (typeof v === "string") values[k] = v; });
  const fieldErrors: Record<string, string> = {};

  const productName = (values.productName ?? "").trim();
  const shortName = (values.shortName ?? "").trim();
  if (productName && (productName.length < 2 || productName.length > 60)) fieldErrors.productName = "De 2 a 60 caracteres";
  if (shortName.length > 30) fieldErrors.shortName = "Até 30 caracteres";
  const useColors = values.useColors === "on";
  const primary = (values.primaryColor ?? "").trim().toLowerCase();
  const sidebar = (values.sidebarColor ?? "").trim().toLowerCase();
  if (useColors) {
    const p = primaryProblem(primary); if (p) fieldErrors.primaryColor = p;
    const q = sidebarProblem(sidebar); if (q) fieldErrors.sidebarColor = q;
  }

  const orgId = s.profile.organization.id;
  const supabase = await createClient();
  const { data: org } = await supabase.from("organizations").select("branding").eq("id", orgId).single();
  const current = (org?.branding ?? {}) as Record<string, unknown>;
  const next: Record<string, unknown> = { ...current };

  // Arquivos: valida todos antes de enviar qualquer um.
  const uploads: { slot: Slot; bytes: Uint8Array; kind: { ext: string; type: string } }[] = [];
  for (const slot of Object.keys(SLOTS) as Slot[]) {
    const f = fd.get(slot);
    if (values[`${slot}Remove`] === "on") { delete next[SLOTS[slot]]; continue; }
    if (!(f instanceof File) || f.size === 0) continue;
    if (f.size > MAX) { fieldErrors[slot] = "Arquivo maior que 1 MB"; continue; }
    const bytes = new Uint8Array(await f.arrayBuffer());
    const kind = sniff(bytes);
    if (!kind) { fieldErrors[slot] = "Envie PNG, JPG ou WebP"; continue; }
    uploads.push({ slot, bytes, kind });
  }
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  for (const u of uploads) {
    const path = `${orgId}/${u.slot}-${Date.now()}.${u.kind.ext}`;
    const { error } = await supabase.storage.from("branding").upload(path, u.bytes, { contentType: u.kind.type, cacheControl: "31536000", upsert: false });
    if (error) return { error: "Não foi possível enviar o logo. Tente novamente.", values };
    next[SLOTS[u.slot]] = supabase.storage.from("branding").getPublicUrl(path).data.publicUrl;
  }

  if (productName) next.productName = productName; else delete next.productName;
  if (shortName) next.shortName = shortName; else delete next.shortName;
  if (useColors && HEX.test(primary) && HEX.test(sidebar)) { next.primaryColor = primary; next.sidebarColor = sidebar; }
  else { delete next.primaryColor; delete next.sidebarColor; }

  const { error } = await supabase.from("organizations").update({ branding: next }).eq("id", orgId);
  if (error) return { error: "Não foi possível salvar a marca.", values };
  revalidatePath("/", "layout");
  return { ok: true, message: "Marca salva. Recarregue a página para ver em todo o sistema." };
}

/** Volta para a identidade padrão (os arquivos enviados ficam guardados). */
export async function resetBranding(): Promise<void> {
  const s = await requireSession();
  if (!s.permissions.has("settings.update")) return;
  const supabase = await createClient();
  await supabase.from("organizations").update({ branding: {} }).eq("id", s.profile.organization.id);
  revalidatePath("/", "layout");
}
