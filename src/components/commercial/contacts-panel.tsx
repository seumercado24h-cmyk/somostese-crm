"use client";
import { useState } from "react";
import { Mail, MessageCircle, Pencil, Phone, Star, Trash2, UserPlus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { deleteContact } from "@/modules/commercial/companies";
import { formatPhone, whatsappLink } from "@/lib/validation/br";
import { ContactForm, type ContactValues } from "./contact-form";

/** Contatos de uma empresa com edição inline. */
export function ContactsPanel({ companyId, contacts, canCreate, canUpdate, canDelete }: { companyId: string; contacts: ContactValues[]; canCreate: boolean; canUpdate: boolean; canDelete: boolean }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  return (
    <div className="grid gap-3">
      {contacts.length === 0 && !adding && <p className="text-sm text-muted-foreground">Nenhum contato cadastrado para esta empresa.</p>}
      <ul className="divide-y divide-border">
        {contacts.map((c) => (
          <li key={c.id} className="py-3">
            {editing === c.id ? (
              <div className="rounded-[var(--radius-control)] border border-border p-4">
                <div className="mb-3 flex items-center justify-between"><p className="font-semibold">Editar contato</p><Button size="icon" variant="ghost" aria-label="Fechar edição" onClick={() => setEditing(null)}><X /></Button></div>
                <ContactForm contact={c} onDone={() => setEditing(null)} />
              </div>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {c.full_name}
                    {c.is_primary && <Badge variant="brand"><Star className="size-3" aria-hidden />Principal</Badge>}
                    {c.is_authorized && <Badge variant="outline">Autorizado</Badge>}
                  </p>
                  {c.job_title && <p className="text-sm text-muted-foreground">{c.job_title}</p>}
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {c.whatsapp && <a className="inline-flex items-center gap-1 text-link hover:underline" href={whatsappLink(c.whatsapp) ?? "#"} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-3.5" aria-hidden />{formatPhone(c.whatsapp)}</a>}
                    {c.phone && <a className="inline-flex items-center gap-1 hover:underline" href={`tel:${c.phone}`}><Phone className="size-3.5" aria-hidden />{formatPhone(c.phone)}</a>}
                    {c.email && <a className="inline-flex items-center gap-1 hover:underline" href={`mailto:${c.email}`}><Mail className="size-3.5" aria-hidden />{c.email}</a>}
                  </div>
                  {c.notes && <p className="mt-1 text-sm text-muted-foreground">{c.notes}</p>}
                </div>
                <div className="flex shrink-0 gap-1">
                  {canUpdate && <Button size="sm" variant="ghost" onClick={() => setEditing(c.id)}><Pencil aria-hidden />Editar</Button>}
                  {canDelete && (
                    <form action={deleteContact}>
                      <input type="hidden" name="id" value={c.id} />
                      <ConfirmSubmit ariaLabel={`Excluir ${c.full_name}`} title="Excluir contato?" description={`${c.full_name} será removido desta empresa. O histórico já registrado é mantido.`}><Trash2 className="size-4" /></ConfirmSubmit>
                    </form>
                  )}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {canCreate && (adding ? (
        <div className="rounded-[var(--radius-control)] border border-border p-4">
          <div className="mb-3 flex items-center justify-between"><p className="font-semibold">Novo contato</p><Button size="icon" variant="ghost" aria-label="Fechar" onClick={() => setAdding(false)}><X /></Button></div>
          <ContactForm companyId={companyId} onDone={() => setAdding(false)} />
        </div>
      ) : (
        <div><Button variant="outline" size="sm" onClick={() => setAdding(true)}><UserPlus aria-hidden />Adicionar contato</Button></div>
      ))}
    </div>
  );
}
