import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Instalação inicial" };

export default async function SetupPage() {
  const supabase = await createClient();
  const { data: boot } = await supabase.rpc("is_bootstrapped");
  if (boot) redirect("/login");
  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-semibold">Instalação inicial</h1>
      <p className="mb-6 mt-1 text-sm text-muted-foreground">Crie a organização e a conta do primeiro administrador. Esta tela só fica disponível uma vez.</p>
      <SetupForm />
    </Card>
  );
}
