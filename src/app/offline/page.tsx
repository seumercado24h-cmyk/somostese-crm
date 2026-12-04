import { BrandLogo } from "@/components/brand/brand-logo";
export const metadata = { title: "Sem conexão" };
export default function Offline() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-brand-black p-6 text-center">
      <BrandLogo variant="symbol" tone="negative" height={72} />
      <h1 className="text-2xl font-semibold text-brand-cream">Sem conexão</h1>
      <p className="max-w-sm text-brand-cream/80">O CRM precisa de internet para mostrar dados atualizados. Verifique sua conexão e tente novamente.</p>
    </main>
  );
}
