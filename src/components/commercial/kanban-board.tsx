"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Dialog } from "radix-ui";
import {
  DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type Announcements, type DragEndEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { CalendarClock, CheckCircle2, Clock, GripVertical, Plus, XCircle } from "lucide-react";
import { moveOpportunityTo, loseOpportunity } from "@/modules/commercial/opportunities";
import { formatCurrency, formatDate } from "@/lib/formatting";
import { Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/forms/submit-button";
import { cn } from "@/lib/utils";
import type { FormState } from "@/lib/validation/form-state";

export type KanbanStage = { id: string; name: string; probability: number };
export type KanbanDeal = {
  id: string; title: string; stageId: string; companyId: string | null; companyName: string; ownerName: string | null;
  amount: number; recurring: number; expectedClose: string | null; idleDays: number;
};

/** Dias sem movimentação a partir dos quais o card fica marcado como parado (como no Pipedrive). */
export const ROTTEN_DAYS = 14;
const WON = "__ganha__";
const LOST = "__perdida__";
const value = (d: KanbanDeal) => d.recurring + d.amount;
const initials = (n: string | null) => (n ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

function DealCard({ deal, today, dragging, overlay }: { deal: KanbanDeal; today: string; dragging?: boolean; overlay?: boolean }) {
  const late = deal.expectedClose && deal.expectedClose < today;
  const rotten = deal.idleDays >= ROTTEN_DAYS;
  return (
    <div className={cn(
      "group rounded-[var(--radius-control)] border bg-card p-3 shadow-sm transition-shadow",
      rotten ? "border-destructive/60" : "border-border",
      dragging && "opacity-40",
      overlay && "rotate-2 cursor-grabbing shadow-lg ring-2 ring-primary/40",
    )}>
      <div className="flex items-start gap-1">
        <Link href={`/opportunities/${deal.id}`} className="min-w-0 flex-1 text-sm font-semibold leading-snug hover:text-primary hover:underline" draggable={false}>{deal.title}</Link>
        <GripVertical className="mt-0.5 size-4 shrink-0 text-muted-foreground opacity-50 group-hover:opacity-100" aria-hidden />
      </div>
      <p className="truncate text-xs text-muted-foreground">{deal.companyName}</p>
      {value(deal) > 0 && (
        <p className="mt-1.5 text-xs">
          {deal.recurring > 0 && <span className="font-semibold">{formatCurrency(deal.recurring)}/mês</span>}
          {deal.recurring > 0 && deal.amount > 0 && " + "}
          {deal.amount > 0 && <span className="font-semibold">{formatCurrency(deal.amount)}</span>}
        </p>
      )}
      <div className="mt-2 flex items-center gap-1.5 text-xs">
        <span title={deal.ownerName ?? "Sem responsável"} className="flex size-6 items-center justify-center rounded-full bg-brand-black text-[10px] font-semibold text-brand-cream">{initials(deal.ownerName)}</span>
        {deal.expectedClose && (
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5", late ? "bg-destructive text-destructive-foreground" : "bg-muted")}>
            <CalendarClock className="size-3" aria-hidden />{formatDate(deal.expectedClose)}
          </span>
        )}
        {rotten && <span className="ml-auto inline-flex items-center gap-1 text-destructive" title="Sem movimentação"><Clock className="size-3" aria-hidden />{deal.idleDays}d parado</span>}
      </div>
    </div>
  );
}

function Draggable({ deal, today, disabled }: { deal: KanbanDeal; today: string; disabled: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: deal.id, data: { deal }, disabled });
  return (
    <li ref={setNodeRef} {...listeners} {...attributes} aria-roledescription="card arrastável" className={cn("touch-manipulation", !disabled && "cursor-grab")}>
      <DealCard deal={deal} today={today} dragging={isDragging} />
    </li>
  );
}

function Column({ stage, deals, today, canMove, canCreate }: { stage: KanbanStage; deals: KanbanDeal[]; today: string; canMove: boolean; canCreate: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  const total = deals.reduce((a, d) => a + value(d), 0);
  return (
    <section ref={setNodeRef} aria-label={stage.name} className={cn("flex w-[17rem] shrink-0 flex-col rounded-[var(--radius-card)] bg-muted/60 p-2 transition-colors", isOver && "bg-primary/10 ring-2 ring-primary/40")}>
      <header className="mb-2 px-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold">{stage.name}</p>
          <span className="rounded-full bg-card px-2 text-xs">{deals.length}</span>
        </div>
        <p className="text-xs text-muted-foreground" title="Total e valor ponderado pela probabilidade da etapa">
          {formatCurrency(total)} · <span className="font-medium">{formatCurrency((total * stage.probability) / 100)}</span> pond. ({stage.probability}%)
        </p>
      </header>
      <ul className="grid min-h-24 content-start gap-2">
        {deals.map((d) => <Draggable key={d.id} deal={d} today={today} disabled={!canMove} />)}
      </ul>
      {canCreate && (
        <Link href={`/opportunities/new?stage=${stage.id}`} className="mt-2 flex items-center justify-center gap-1 rounded-[var(--radius-control)] py-1.5 text-xs font-medium text-muted-foreground hover:bg-card hover:text-foreground">
          <Plus className="size-3.5" aria-hidden />Negociação
        </Link>
      )}
    </section>
  );
}

function OutcomeZone({ id, label, icon: Icon, tone }: { id: string; label: string; icon: typeof CheckCircle2; tone: "won" | "lost" }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={cn(
      "flex flex-1 items-center justify-center gap-2 rounded-[var(--radius-card)] border-2 border-dashed bg-card py-5 text-sm font-semibold shadow-lg transition-colors",
      tone === "won" ? "border-success text-success" : "border-destructive text-destructive",
      isOver && (tone === "won" ? "bg-success text-success-foreground" : "bg-destructive text-destructive-foreground"),
    )}>
      <Icon className="size-5" aria-hidden />{label}
    </div>
  );
}

function LoseDialog({ deal, onClose, onLost }: { deal: KanbanDeal | null; onClose: () => void; onLost: (id: string) => void }) {
  const [state, action] = useActionState<FormState, FormData>(loseOpportunity, {});
  useEffect(() => { if (state.ok && deal) onLost(deal.id); }, [state, deal, onLost]);
  return (
    <Dialog.Root open={!!deal} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-brand-black/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-card)] bg-card p-6 shadow-[var(--shadow-card)]">
          <Dialog.Title className="text-lg font-semibold">Marcar como perdida</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">{deal?.title}</Dialog.Description>
          <form action={action} noValidate className="mt-4 grid gap-3">
            <input type="hidden" name="id" value={deal?.id ?? ""} />
            {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
            <Field id="k-lostReason" label="Por que foi perdida? *" error={state.fieldErrors?.lostReason} hint="Preço, prazo, escolheu concorrente, sem resposta…">
              <Textarea id="k-lostReason" name="lostReason" rows={3} autoFocus />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
              <SubmitButton variant="destructive">Confirmar perda</SubmitButton>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Funil visual: arraste os cards entre etapas (mouse, toque ou teclado). Soltar em Ganha abre o registro da venda. */
export function KanbanBoard({ stages, deals: initial, today, canMove, canCreate, canSell }: {
  stages: KanbanStage[]; deals: KanbanDeal[]; today: string; canMove: boolean; canCreate: boolean; canSell: boolean;
}) {
  const router = useRouter();
  const [deals, setDeals] = useState(initial);
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) { setSeen(initial); setDeals(initial); }
  const [active, setActive] = useState<KanbanDeal | null>(null);
  const [losing, setLosing] = useState<KanbanDeal | null>(null);
  const [, startTransition] = useTransition();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
  const stageName = (id: string | number | undefined) => (id === WON ? "Ganha" : id === LOST ? "Perdida" : stages.find((s) => s.id === id)?.name ?? "");
  const announcements: Announcements = {
    onDragStart: ({ active: a }) => `Pegou ${(a.data.current?.deal as KanbanDeal)?.title}. Use as setas para escolher a etapa e Espaço para soltar.`,
    onDragOver: ({ over }) => (over ? `Sobre a etapa ${stageName(over.id)}.` : "Fora das etapas."),
    onDragEnd: ({ active: a, over }) => (over ? `${(a.data.current?.deal as KanbanDeal)?.title} solto em ${stageName(over.id)}.` : "Movimento cancelado."),
    onDragCancel: () => "Movimento cancelado.",
  };

  function onDragStart(e: DragStartEvent) {
    setActive((e.active.data.current?.deal as KanbanDeal) ?? null);
  }
  function onDragEnd(e: DragEndEvent) {
    setActive(null);
    const deal = e.active.data.current?.deal as KanbanDeal | undefined;
    const target = e.over?.id as string | undefined;
    if (!deal || !target || target === deal.stageId) return;
    if (target === WON) {
      if (!deal.companyId) { toast.error("Vincule uma empresa à negociação antes de registrar a venda."); return; }
      router.push(`/sales/new?company=${deal.companyId}&opportunity=${deal.id}`);
      return;
    }
    if (target === LOST) { setLosing(deal); return; }
    const before = deals;
    setDeals((ds) => ds.map((d) => (d.id === deal.id ? { ...d, stageId: target, idleDays: 0 } : d)));
    startTransition(async () => {
      const r = await moveOpportunityTo(deal.id, target);
      if (!r.ok) { setDeals(before); toast.error(r.error ?? "Não foi possível mover."); }
      else router.refresh();
    });
  }

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)} accessibility={{ announcements, screenReaderInstructions: { draggable: "Para mover, pressione Espaço, use as setas e pressione Espaço de novo para soltar. Esc cancela." } }}>
      <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex gap-3">
          {stages.map((s) => <Column key={s.id} stage={s} deals={deals.filter((d) => d.stageId === s.id)} today={today} canMove={canMove} canCreate={canCreate} />)}
        </div>
      </div>
      {active && canMove && (
        <div className="fixed inset-x-0 bottom-20 z-40 flex gap-3 px-4 lg:bottom-6 lg:left-auto lg:right-8 lg:w-[34rem]">
          {canSell && <OutcomeZone id={WON} label="Ganha: registrar venda" icon={CheckCircle2} tone="won" />}
          <OutcomeZone id={LOST} label="Perdida" icon={XCircle} tone="lost" />
        </div>
      )}
      <DragOverlay dropAnimation={null}>{active ? <DealCard deal={active} today={today} overlay /> : null}</DragOverlay>
      <LoseDialog
        key={losing?.id ?? "none"}
        deal={losing}
        onClose={() => setLosing(null)}
        onLost={(id) => { setLosing(null); setDeals((ds) => ds.filter((d) => d.id !== id)); toast.success("Negociação marcada como perdida."); router.refresh(); }}
      />
    </DndContext>
  );
}
