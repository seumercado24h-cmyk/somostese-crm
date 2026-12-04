"use server";
import Anthropic from "@anthropic-ai/sdk";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guard } from "@/modules/commercial/shared";
import { AI_KINDS, aiConfigured, buildContext, type AiKind } from "./context";

export type AiState = { ok?: boolean; error?: string; output?: string; label?: string; kind?: AiKind; values?: Record<string, string> };

const MODEL = "claude-opus-5-5";
const SYSTEM = `Você é o analista de inteligência do CRM de uma agência de marketing brasileira (marketing, vendas e audiovisual), que trabalha pelo Método TESE: Território, Estratégia, Sistema e Evolução.
Responda sempre em português do Brasil, com linguagem direta de quem trabalha em agência.
Use somente os dados fornecidos. Quando um dado faltar, diga que falta; nunca invente números, nomes, datas ou fatos.
Formato: títulos curtos começando com "## " e itens começando com "- ". Sem tabelas, sem negrito com asteriscos. Seja objetivo: no máximo cerca de 350 palavras.`;

function apiKeyShape() {
  // Tolera o que costuma vir junto ao colar: espaços, aspas e o próprio "ANTHROPIC_API_KEY=" na frente.
  return (process.env.ANTHROPIC_API_KEY ?? "").trim().replace(/^(export\s+)?ANTHROPIC_API_KEY\s*[=:]\s*/i, "").replace(/^["']|["']$/g, "").trim();
}

export async function runAi(_: AiState, fd: FormData): Promise<AiState> {
  const g = await guard("ai.use");
  if (!g.ok) return { error: g.state.error };
  const values = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
  const kind = values.kind as AiKind;
  if (!(kind in AI_KINDS)) return { error: "Escolha o tipo de análise.", values };
  const id = values[`target_${kind}`] ?? "";
  if (kind !== "relatorio" && !/^[0-9a-f-]{36}$/i.test(id)) return { error: `Selecione: ${AI_KINDS[kind].target.toLowerCase()}.`, values, kind };
  if (kind === "relatorio" && !(values.from && values.to && values.from <= values.to)) return { error: "Informe um período válido.", values, kind };
  if (!aiConfigured()) return { error: "A IA ainda não está configurada: falta a chave ANTHROPIC_API_KEY na Vercel.", values, kind };

  const ctx = await buildContext(kind, id, { from: values.from, to: values.to });
  if (!ctx) return { error: "Registro não encontrado ou sem permissão para vê-lo.", values, kind };

  const supabase = await createClient();
  const log = (row: { status: "sucesso" | "falha"; output?: string; error?: string; input_tokens?: number; output_tokens?: number; model?: string }) =>
    supabase.from("ai_requests").insert({ profile_id: g.session.profile.id, kind, entity_id: kind === "relatorio" ? null : id, entity_label: ctx.label.slice(0, 200), ...row });

  try {
    // Aspas, espaços e quebras de linha coladas junto com a chave na Vercel não devem derrubar a IA.
    const apiKey = apiKeyShape();
    const client = new Anthropic({ apiKey });
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      output_config: { effort: "low" },
      // Se o modelo principal recusar, a própria API tenta o modelo de reserva indicado para o caso.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      messages: [{ role: "user", content: `${ctx.task}\n\n<dados_do_crm>\n${ctx.data}\n</dados_do_crm>` }],
    });
    if (response.stop_reason === "refusal") {
      await log({ status: "falha", error: "Análise recusada pelo modelo.", model: response.model });
      revalidatePath("/ai");
      return { error: "A IA não conseguiu fazer esta análise. Tente outro registro.", values, kind };
    }
    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
    if (!text) {
      await log({ status: "falha", error: `Resposta vazia (${response.stop_reason})`, model: response.model });
      revalidatePath("/ai");
      return { error: "A IA não devolveu texto. Tente de novo.", values, kind };
    }
    await log({ status: "sucesso", output: text, input_tokens: response.usage.input_tokens, output_tokens: response.usage.output_tokens, model: response.model });
    revalidatePath("/ai");
    return { ok: true, output: text, label: ctx.label, kind, values };
  } catch (e) {
    let msg = "Não foi possível falar com a IA agora. Tente em instantes.";
    if (e instanceof Anthropic.AuthenticationError) msg = /^sk-ant-api\d\d-/.test(apiKeyShape()) ? "A chave da IA foi recusada pela Anthropic: ela pode ter sido apagada ou copiada pela metade. Gere outra e troque a ANTHROPIC_API_KEY na Vercel." : "A chave salva na Vercel não tem o formato de chave da API (deve começar com sk-ant-api03-). Troque a ANTHROPIC_API_KEY.";
    else if (e instanceof Anthropic.PermissionDeniedError) msg = "A conta da IA não tem permissão para este modelo ou está sem créditos.";
    else if (e instanceof Anthropic.RateLimitError) msg = "Muitas análises seguidas. Aguarde um minuto e tente de novo.";
    else if (e instanceof Anthropic.BadRequestError && /credit|balance/i.test(e.message)) msg = "A conta da IA está sem créditos. Adicione créditos no console da Anthropic.";
    await log({ status: "falha", error: e instanceof Error ? e.message.slice(0, 500) : "erro desconhecido", model: MODEL });
    revalidatePath("/ai");
    return { error: msg, values, kind };
  }
}
