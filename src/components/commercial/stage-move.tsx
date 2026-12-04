"use client";
import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { moveOpportunity } from "@/modules/commercial/opportunities";
import { NativeSelect } from "@/components/ui/input";

function Select({ stages, current, label }: { stages: { id: string; name: string }[]; current: string; label: string }) {
  const { pending } = useFormStatus();
  return (
    <NativeSelect name="stageId" defaultValue={current} aria-label={label} disabled={pending} className="h-8 text-xs"
      onChange={(e) => e.currentTarget.form?.requestSubmit()}>
      {stages.map((s) => <option key={s.id} value={s.id}>{pending ? "Movendo…" : s.name}</option>)}
    </NativeSelect>
  );
}

/** Seletor de etapa que move a negociação no kanban ao trocar. */
export function StageMove({ id, stages, current, title }: { id: string; stages: { id: string; name: string }[]; current: string; title: string }) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} action={moveOpportunity}>
      <input type="hidden" name="id" value={id} />
      <Select stages={stages} current={current} label={`Mover ${title} para a etapa`} />
    </form>
  );
}
