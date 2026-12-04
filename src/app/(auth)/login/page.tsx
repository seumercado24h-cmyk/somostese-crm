import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: boot } = await supabase.rpc("is_bootstrapped");
  if (boot === false) redirect("/setup");
  const notice = sp.erro === "perfil" ? "Sua conta não está ativa nesta organização. Fale com o administrador." : undefined;
  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-semibold">Entrar</h1>
      <p className="mb-6 mt-1 text-sm text-muted-foreground">Acesse o CRM com sua conta corporativa.</p>
      <LoginForm next={sp.next} notice={notice} />
    </Card>
  );
}
