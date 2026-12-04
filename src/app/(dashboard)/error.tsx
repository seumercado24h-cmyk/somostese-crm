"use client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl space-y-4 py-10">
      <Alert type="error" title="Não foi possível carregar esta página">
        Ocorreu um erro ao consultar os dados. Tente novamente; se persistir, informe o código {error.digest ?? "—"} ao administrador.
      </Alert>
      <Button onClick={reset} variant="outline">Tentar novamente</Button>
    </div>
  );
}
