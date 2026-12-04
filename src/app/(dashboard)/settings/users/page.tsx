import { Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { CreateMemberForm, CreateTeamForm, MemberRowForm } from "./forms";

export const metadata = { title: "Usuários e equipes" };

export default async function UsersPage() {
  const s = await requirePermission("users.read");
  const supabase = await createClient();
  const [{ data: members, error }, { data: teams }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, job_title, avatar_url, is_active, team_id, role:roles(key, name)").order("full_name"),
    supabase.from("teams").select("id, name").order("name"),
  ]);
  if (error) throw new Error(error.message);
  const canUpdate = s.permissions.has("users.update");

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader><CardTitle>Colaboradores</CardTitle><CardDescription>{members?.length ?? 0} usuário(s) na organização.</CardDescription></CardHeader>
        <CardContent>
          {!members?.length ? <EmptyState icon={Users} title="Nenhum usuário" /> : (
            <ul className="divide-y divide-border">
              {members.map((m) => {
                const role = m.role as unknown as { key: string; name: string };
                return (
                  <li key={m.id} className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={m.full_name} src={m.avatar_url} size={40} />
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 truncate font-semibold">{m.full_name}{!m.is_active && <Badge variant="outline">Inativo</Badge>}{m.id === s.user.id && <Badge variant="brand">Você</Badge>}</p>
                        <p className="truncate text-sm text-muted-foreground">{m.email}{m.job_title ? ` · ${m.job_title}` : ""} · {role.name}</p>
                      </div>
                    </div>
                    {canUpdate && <MemberRowForm member={{ id: m.id, role: role.key, teamId: m.team_id, isActive: m.is_active }} teams={teams ?? []} disabled={m.id === s.user.id} />}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
      {s.permissions.has("users.create") && (
        <>
          <Card>
            <CardHeader><CardTitle>Novo usuário</CardTitle><CardDescription>O acesso é liberado imediatamente com a senha inicial definida aqui.</CardDescription></CardHeader>
            <CardContent><CreateMemberForm teams={teams ?? []} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Equipes</CardTitle><CardDescription>{teams?.length ? teams.map((t) => t.name).join(" · ") : "Nenhuma equipe cadastrada."}</CardDescription></CardHeader>
            <CardContent><CreateTeamForm /></CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
