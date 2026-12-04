import { ModulePlanned } from "@/components/layout/module-planned";
import { allNavItems } from "@/config/navigation";
import { requirePermission } from "@/lib/services/session";

const item = allNavItems.find((i) => i.href === "/customer-success")!;
export const metadata = { title: item.label };

export default async function Page() {
  await requirePermission(item.permission);
  return <ModulePlanned item={item} />;
}
