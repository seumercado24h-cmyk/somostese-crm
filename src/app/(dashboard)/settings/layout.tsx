import { requireSession } from "@/lib/services/session";
import { SettingsNav } from "./settings-nav";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  return (
    <div className="mx-auto max-w-5xl">
      <SettingsNav permissions={s.permissions.toArray()} />
      {children}
    </div>
  );
}
