import { BrandLogo } from "@/components/brand/brand-logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-brand-gradient lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div aria-hidden className="absolute -right-24 -top-24 size-96 rounded-full border-[48px] border-white/10" />
        <div aria-hidden className="absolute -bottom-32 -left-20 size-[28rem] rounded-full border-[64px] border-black/5" />
        <span />
        <div className="relative max-w-lg">
          <p className="text-[40px] font-bold leading-tight text-brand-white">Toda a jornada do cliente em um só lugar.</p>
          <p className="mt-4 text-2xl font-semibold leading-snug text-brand-white">Leads, propostas, contratos, entregas e resultados.</p>
        </div>
        <span />
      </aside>
      <main className="flex items-center justify-center bg-background px-4 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 flex justify-center">
            <BrandLogo variant="horizontal" height={64} priority />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
