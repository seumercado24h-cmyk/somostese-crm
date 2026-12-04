import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "Acesso negado" };
export default function NoPermission() {
  return (
    <Card>
      <EmptyState icon={ShieldAlert} title="Você não tem acesso a este módulo"
        description="Seu perfil não possui permissão para esta área. Solicite acesso ao administrador."
        action={<Link href="/dashboard" className="text-sm font-medium text-link hover:underline">Voltar ao Dashboard</Link>} className="py-16" />
    </Card>
  );
}
