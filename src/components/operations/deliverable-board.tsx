"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type Announcements, type DragEndEvent,
} from "@dnd-kit/core";
import { CalendarClock, GripVertical, RotateCcw } from "lucide-react";
import { moveDeliverable } from "@/modules/operations/deliverables";
import { DELIVERABLE_STATUS } from "@/lib/validation/operations";
import { formatDate } from "@/lib/formatting";
import { cn } from "@/lib/utils";

export type BoardDeliverable = {
  id: string; title: string; status: string; type: string | null; companyName: string; projectName: string | null;
  assignee: string | null; dueDate: string | null; revisions: number;
};
type Status = keyof typeof DELIVERABLE_STATUS;
const COLUMNS = Object.keys(DELIVERABLE_STATUS) as Status[];
const initials = (n: string | null) => (n ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

function Card({ d, today, dragging, overlay }: { d: BoardDeliverable; today: string; dragging?: boolean; overlay?: boolean }) {
  const late = d.dueDate && d.dueDate < today && d.status !== "entregue" && d.status !== "aprovado";
  return (
    <div className={cn("group rounded-[var(--radius-control)] border border-border bg-card p-3 shadow-sm", dragging && "opacity-40", overlay && "rotate-2 shadow-lg ring-2 ring-primary/40")}>
      <div className="flex items-start gap-1">
        <Link href={`/deliverables/${d.id}`} draggable={false} className="min-w-0 flex-1 text-sm font-semibold leading-snug hover:text-primary hover:underline">{d.title}</Link>
        <GripVertical className="mt-0.5 size-4 shrink-0 text-muted-foreground opacity-50 group-hover:opacity-100" aria-hidden />
      </div>
      <p className="truncate text-xs text-muted-foreground">{d.companyName}{d.projectName ? ` · ${d.projectName}` : ""}</p>
      {d.type && <p className="mt-1 text-xs">{d.type}</p>}
      <div className="mt-2 flex items-center gap-1.5 text-xs">
        <span title={d.assignee ?? "Sem responsável"} className="flex size-6 items-center justify-center rounded-full bg-brand-black text-[10px] font-semibold text-brand-cream">{initials(d.assignee)}</span>
        {d.dueDate && (
          <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5", late ? "bg-destructive text-destructive-foreground" : "bg-muted")}>
            <CalendarClock className="size-3" aria-hidden />{formatDate(d.dueDate)}
          </span>
        )}
        {d.revisions > 0 && <span className="ml-auto inline-flex items-center gap-1 text-muted-foreground" title="Rodadas de ajuste pedidas pelo cliente"><RotateCcw className="size-3" aria-hidden />{d.revisions}</span>}
      </div>
    </div>
  );
}

function Item({ d, today, disabled }: { d: BoardDeliverable; today: string; disabled: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: d.id, data: { d }, disabled });
  return (
    <li ref={setNodeRef} {...listeners} {...attributes} aria-roledescription="card arrastável" className={cn("touch-manipulation", !disabled && "cursor-grab")}>
      <Card d={d} today={today} dragging={isDragging} />
    </li>
  );
}

function Column({ status, items, today, canMove }: { status: Status; items: BoardDeliverable[]; today: string; canMove: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} aria-label={DELIVERABLE_STATUS[status]} className={cn("flex w-[16rem] shrink-0 flex-col rounded-[var(--radius-card)] bg-muted/60 p-2", isOver && "bg-primary/10 ring-2 ring-primary/40")}>
      <header className="mb-2 flex items-center justify-between px-1">
        <p className="text-sm font-semibold">{DELIVERABLE_STATUS[status]}</p>
        <span className="rounded-full bg-card px-2 text-xs">{items.length}</span>
      </header>
      <ul className="grid min-h-24 content-start gap-2">{items.map((d) => <Item key={d.id} d={d} today={today} disabled={!canMove} />)}</ul>
    </section>
  );
}

/** Quadro de produção: arraste a entrega entre as etapas, do "A fazer" ao "Entregue". */
export function DeliverableBoard({ items: initial, today, canMove }: { items: BoardDeliverable[]; today: string; canMove: boolean }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) { setSeen(initial); setItems(initial); }
  const [active, setActive] = useState<BoardDeliverable | null>(null);
  const [, start] = useTransition();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
  const label = (id: unknown) => DELIVERABLE_STATUS[id as Status] ?? "";
  const announcements: Announcements = {
    onDragStart: ({ active: a }) => `Pegou ${(a.data.current?.d as BoardDeliverable)?.title}. Use as setas e Espaço para soltar.`,
    onDragOver: ({ over }) => (over ? `Sobre ${label(over.id)}.` : "Fora das colunas."),
    onDragEnd: ({ active: a, over }) => (over ? `${(a.data.current?.d as BoardDeliverable)?.title} movida para ${label(over.id)}.` : "Movimento cancelado."),
    onDragCancel: () => "Movimento cancelado.",
  };
  function onDragEnd(e: DragEndEvent) {
    setActive(null);
    const d = e.active.data.current?.d as BoardDeliverable | undefined;
    const target = e.over?.id as Status | undefined;
    if (!d || !target || target === d.status) return;
    const before = items;
    setItems((xs) => xs.map((x) => (x.id === d.id ? { ...x, status: target, revisions: target === "ajustes" ? x.revisions + 1 : x.revisions } : x)));
    start(async () => {
      const r = await moveDeliverable(d.id, target);
      if (!r.ok) { setItems(before); toast.error(r.error ?? "Não foi possível mover."); } else router.refresh();
    });
  }
  return (
    <DndContext sensors={sensors} onDragStart={(e) => setActive((e.active.data.current?.d as BoardDeliverable) ?? null)} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)}
      accessibility={{ announcements, screenReaderInstructions: { draggable: "Para mover, pressione Espaço, use as setas e pressione Espaço de novo para soltar. Esc cancela." } }}>
      <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex gap-3">{COLUMNS.map((s) => <Column key={s} status={s} items={items.filter((d) => d.status === s)} today={today} canMove={canMove} />)}</div>
      </div>
      <DragOverlay dropAnimation={null}>{active ? <Card d={active} today={today} overlay /> : null}</DragOverlay>
    </DndContext>
  );
}
