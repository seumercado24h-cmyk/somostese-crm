import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/modules/auth/actions";
import { MfaForm } from "./mfa-form";

export const metadata: Metadata = { title: "Verificação em duas etapas" };

export default async function MfaPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const verified = factors?.totp?.find((f) => f.status === "verified");
  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-semibold">Verificação em duas etapas</h1>
      <p className="mb-6 mt-1 text-sm text-muted-foreground">
        {verified ? "Digite o código do seu aplicativo autenticador." : "Seu perfil exige autenticação em duas etapas. Cadastre um aplicativo autenticador."}
      </p>
      <MfaForm existingFactorId={verified?.id} />
      <form action={signOut} className="mt-4 text-center">
        <button type="submit" className="text-sm font-medium text-link hover:underline">Sair e entrar com outra conta</button>
      </form>
    </Card>
  );
}
