import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { NavItem } from "@/config/navigation";

/** Página de módulo ainda não entregue: rota própria, sem botões decorativos nem dados simulados. */
export function ModulePlanned({ item }: { item: Pick<NavItem, "label" | "description" | "phase" | "icon"> }) {
  return (
    <Card>
      <EmptyState
        icon={item.icon}
        title={`${item.label} — previsto para a Fase ${item.phase}`}
        description={
          <>
            <p>{item.description}</p>
            <p className="mt-2">A rota, as permissões e as tabelas no banco já estão prontas. As telas de operação serão entregues na Fase {item.phase}.</p>
          </>
        }
        className="py-16"
      />
    </Card>
  );
}
