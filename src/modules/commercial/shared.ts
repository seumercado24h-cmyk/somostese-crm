import "server-only";
import { requireSession } from "@/lib/services/session";
import type { FormState } from "@/lib/validation/form-state";

/** Garante sessão e permissão em server actions; devolve mensagem amigável quando faltar acesso. */
export async function guard(permission: string): Promise<{ ok: true; session: Awaited<ReturnType<typeof requireSession>> } | { ok: false; state: FormState }> {
  const session = await requireSession();
  if (!session.permissions.has(permission)) return { ok: false, state: { error: "Você não tem permissão para esta ação." } };
  return { ok: true, session };
}

/** Converte erros do Postgres/PostgREST em mensagens em português. */
export function dbErrorMessage(error: { code?: string; message?: string } | null | undefined, fallback: string) {
  if (!error) return fallback;
  if (error.code === "23505") {
    if (error.message?.includes("cnpj")) return "Já existe uma empresa com este CNPJ.";
    if (error.message?.includes("contacts_one_primary")) return "Esta empresa já tem um contato principal.";
    if (error.message?.includes("number")) return "Já existe um registro com este número.";
    return "Registro duplicado.";
  }
  if (error.code === "42501") return error.message?.startsWith("Sem permissão") || error.message?.includes("inválid") ? error.message : "Você não tem permissão para esta ação.";
  if (error.code === "P0001" || error.code === "P0002" || error.code === "22023") return error.message ?? fallback;
  if (error.code === "23503") return "Este registro está vinculado a outros e não pode ser removido.";
  if (error.code === "23514") return "Algum valor está fora do permitido. Revise os campos.";
  return fallback;
}
