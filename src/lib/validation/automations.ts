import { z } from "zod";

/** Parâmetro editável de cada regra (o restante é fixo no catálogo do banco). */
export const RULE_PARAMS: Record<string, { field: string; label: string; min: number; max: number; unit: string } | { field: "membros"; label: string }> = {
  lead_distribuir: { field: "membros", label: "Vendedores no rodízio" },
  lead_sem_contato: { field: "horas", label: "Alertar depois de", min: 1, max: 720, unit: "horas sem contato" },
  proposta_followup: { field: "dias", label: "Criar follow-up depois de", min: 1, max: 60, unit: "dias sem resposta" },
  venda_implantacao: { field: "prazo_dias", label: "Prazo do projeto de implantação", min: 1, max: 365, unit: "dias" },
  cliente_sem_contato: { field: "dias", label: "Criar tarefa depois de", min: 7, max: 365, unit: "dias sem contato" },
};

export const TRIGGER_LABEL: Record<string, string> = {
  "lead.criado": "Quando um lead é cadastrado",
  "venda.confirmada": "Quando uma venda é registrada",
  "cliente.ativado": "Quando uma empresa vira cliente",
  "expansao.registrada": "Quando uma expansão é registrada",
  agendado: "Verificação a cada 15 minutos",
};

export const RUN_STATUS = { sucesso: "Sucesso", falha: "Falha", executando: "Executando", pendente: "Pendente" } as const;
export const RUN_STATUS_VARIANT = { sucesso: "success", falha: "destructive", executando: "warning", pendente: "neutral" } as const;

export function ruleParamSchema(key: string) {
  const p = RULE_PARAMS[key];
  if (!p) return z.object({});
  if (p.field === "membros") return z.object({ membros: z.array(z.uuid()).max(100) });
  const n = p as { field: string; min: number; max: number };
  return z.object({
    [n.field]: z.coerce.number({ message: "Informe um número" }).int("Use um número inteiro").min(n.min, `Mínimo ${n.min}`).max(n.max, `Máximo ${n.max}`),
  });
}
