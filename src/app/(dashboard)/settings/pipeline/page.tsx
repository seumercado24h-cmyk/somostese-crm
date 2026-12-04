import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { deleteStage, moveStage } from "@/modules/settings/pipeline";
import { AddStageForm, StageRowForm } from "./stage-forms";

export const metadata = { title: "Funil" };

export default async function PipelineSettingsPage() {
  const s = await requirePermission("pipeline.read");
  const supabase = await createClient();
  const [{ data: stages }, { data: used }] = await Promise.all([
    supabase.from("pipeline_stages").select("id, name, position, probability, is_won, is_lost").order("position"),
    supabase.from("opportunities").select("stage_id").limit(5000),
  ]);
  const inUse = new Map<string, number>();
  for (const o of used ?? []) inUse.set(o.stage_id, (inUse.get(o.stage_id) ?? 0) + 1);
  const all = stages ?? [];
  const open = all.filter((x) => !x.is_won && !x.is_lost);
  const canUpdate = s.permissions.has("pipeline.update");
  const canDelete = s.permissions.has("pipeline.delete");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Etapas do funil</CardTitle>
        <CardDescription>A ordem aqui é a ordem das colunas no Funil comercial. A probabilidade alimenta o valor ponderado de cada coluna.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ol className="divide-y divide-border rounded-[var(--radius-control)] border border-border">
          {all.map((st) => {
            const idx = open.findIndex((x) => x.id === st.id);
            const fixed = st.is_won || st.is_lost;
            const count = inUse.get(st.id) ?? 0;
            return (
              <li key={st.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
                <div className="flex w-24 shrink-0 items-center gap-1">
                  {fixed ? <Badge variant={st.is_won ? "success" : "outline"}>{st.is_won ? "Ganho" : "Perda"}</Badge> : canUpdate && (
                    <>
                      <form action={moveStage}><input type="hidden" name="id" value={st.id} /><input type="hidden" name="dir" value="-1" />
                        <button type="submit" disabled={idx === 0} aria-label={`Subir ${st.name}`} className="rounded-md p-1.5 hover:bg-muted disabled:opacity-30"><ArrowUp className="size-4" /></button></form>
                      <form action={moveStage}><input type="hidden" name="id" value={st.id} /><input type="hidden" name="dir" value="1" />
                        <button type="submit" disabled={idx === open.length - 1} aria-label={`Descer ${st.name}`} className="rounded-md p-1.5 hover:bg-muted disabled:opacity-30"><ArrowDown className="size-4" /></button></form>
                    </>
                  )}
                </div>
                <StageRowForm id={st.id} name={st.name} probability={st.probability} fixed={fixed} disabled={!canUpdate} />
                <div className="flex w-28 shrink-0 items-center justify-end gap-1 text-xs text-muted-foreground">
                  {count > 0 ? `${count} negociação(ões)` : !fixed && canDelete && open.length > 1 && (
                    <form action={deleteStage}><input type="hidden" name="id" value={st.id} />
                      <ConfirmSubmit ariaLabel={`Excluir ${st.name}`} title="Excluir etapa?" description={`A etapa ${st.name} sairá do funil.`}><Trash2 className="size-4" /></ConfirmSubmit></form>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        {s.permissions.has("pipeline.create") && <AddStageForm />}
        <p className="text-xs text-muted-foreground">Etapas com negociações não podem ser excluídas: mova as negociações antes. Ganho e perda são fixas (só o nome muda).</p>
      </CardContent>
    </Card>
  );
}
