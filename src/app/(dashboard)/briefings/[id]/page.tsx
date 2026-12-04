import Link from "next/link";
import { notFound } from "next/navigation";
import { Printer } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { requirePermission } from "@/lib/services/session";
import { createClient } from "@/lib/supabase/server";
import { BRIEFING_SECTIONS, BRIEFING_STATUS, BRIEFING_STATUS_VARIANT } from "@/lib/validation/operations";
import { formatDateTime } from "@/lib/formatting";
import { companyName, loadCompanyOptions, loadMembers } from "@/modules/commercial/queries";
import { loadProjectOptions } from "@/modules/operations/queries";
import { deleteBriefing } from "@/modules/operations/briefings";
import { BriefingForm } from "../briefing-form";

export const metadata = { title: "Briefing" };

export default async function BriefingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission("briefings.read");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: b } = await supabase.from("briefings").select("*, company:companies(id, legal_name, trade_name), project:projects(id, name), owner:profiles!briefings_owner_id_fkey(full_name)").eq("id", id).maybeSingle();
  if (!b) notFound();
  const canEdit = s.permissions.has("briefings.update");
  const editing = canEdit && sp.editar === "1";
  const [companies, projects, members] = editing ? await Promise.all([loadCompanyOptions(), loadProjectOptions(false), loadMembers()]) : [[], [], []];
  const company = b.company as unknown as { id: string; legal_name: string; trade_name: string | null };
  const project = b.project as unknown as { id: string; name: string } | null;
  const owner = b.owner as unknown as { full_name: string } | null;
  const content = (b.content ?? {}) as Record<string, string>;

  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      {sp.novo && <Alert type="success">Briefing criado.</Alert>}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm print:hidden"><Link href="/briefings" className="text-muted-foreground hover:underline">Briefings</Link></p>
          <h2 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold">{b.title}
            <Badge variant={BRIEFING_STATUS_VARIANT[b.status as keyof typeof BRIEFING_STATUS_VARIANT]}>{BRIEFING_STATUS[b.status as keyof typeof BRIEFING_STATUS]}</Badge></h2>
          <p className="text-sm text-muted-foreground">
            <Link className="font-medium text-foreground hover:underline" href={`/companies/${company.id}`}>{companyName(company)}</Link>
            {project && <> · <Link className="hover:underline" href={`/projects/${project.id}`}>{project.name}</Link></>}
            {owner && <> · {owner.full_name}</>}
            {" · "}atualizado em {formatDateTime(b.updated_at)}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          {canEdit && !editing && <Button variant="outline" asChild><Link href={`/briefings/${b.id}?editar=1`}>Editar</Link></Button>}
          {editing && <Button variant="ghost" asChild><Link href={`/briefings/${b.id}`}>Ver briefing</Link></Button>}
        </div>
      </div>

      {editing ? (
        <Card><CardContent className="pt-6">
          <BriefingForm companies={companies} projects={projects} members={members}
            briefing={{ id: b.id, title: b.title, company_id: b.company_id, project_id: b.project_id, owner_id: b.owner_id, status: b.status, content }} />
        </CardContent></Card>
      ) : (
        <>
          {BRIEFING_SECTIONS.map((sec, i) => (
            <Card key={sec.step}>
              <CardHeader><CardTitle><span className="text-primary">{i + 1}.</span> {sec.step}</CardTitle></CardHeader>
              <CardContent className="grid gap-4">
                {sec.fields.map((f) => (
                  <div key={f.key}>
                    <p className="text-sm font-semibold">{f.label}</p>
                    {content[f.key] ? <p className="mt-1 whitespace-pre-wrap text-sm">{content[f.key]}</p> : <p className="mt-1 text-sm italic text-muted-foreground">Não preenchido</p>}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
          <p className="text-xs text-muted-foreground print:hidden"><Printer className="mr-1 inline size-3.5" aria-hidden />Para enviar ao cliente, use Imprimir → Salvar como PDF no navegador.</p>
        </>
      )}
      {s.permissions.has("briefings.delete") && (
        <form action={deleteBriefing} className="print:hidden"><input type="hidden" name="id" value={b.id} />
          <ConfirmSubmit ariaLabel="Excluir briefing" title="Excluir briefing?" description="O briefing será apagado definitivamente.">Excluir briefing</ConfirmSubmit>
        </form>
      )}
    </div>
  );
}
