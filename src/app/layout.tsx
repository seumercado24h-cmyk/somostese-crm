import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import { ServiceWorkerRegister } from "@/components/layout/sw-register";
import { BrandingProvider } from "@/components/brand/branding-provider";
import { getBranding } from "@/lib/branding";
import { brandCss } from "@/lib/branding/colors";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const b = await getBranding();
  return {
    title: { default: b.productName, template: `%s · ${b.productName}` },
    description: `CRM ${b.name}: jornada comercial, operação e relacionamento com clientes.`,
    applicationName: b.productName,
    appleWebApp: { capable: true, title: b.shortName, statusBarStyle: "black" },
    icons: b.isDefault
      ? { icon: [{ url: "/favicon.ico" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/icons/apple-touch-icon.png" }
      : b.symbolUrl ? { icon: [{ url: b.symbolUrl }], apple: b.symbolUrl } : undefined,
    robots: { index: false, follow: false },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const b = await getBranding();
  return { themeColor: b.sidebarColor ?? "#111111", width: "device-width", initialScale: 1, viewportFit: "cover" };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const branding = await getBranding();
  const css = brandCss(branding.primaryColor, branding.sidebarColor);
  return (
    <html lang="pt-BR" className={inter.variable}>
      <head>{css ? <style id="org-brand" dangerouslySetInnerHTML={{ __html: css }} /> : null}</head>
      <body className="antialiased">
        <BrandingProvider value={branding}>
          {children}
        </BrandingProvider>
        <Toaster position="top-right" richColors closeButton />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
