import type { MetadataRoute } from "next";
import { getBranding } from "@/lib/branding";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const b = await getBranding();
  const icons: MetadataRoute.Manifest["icons"] = b.isDefault || !b.symbolUrl
    ? [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ]
    : [{ src: b.symbolUrl, sizes: "any", purpose: "any" }];
  return {
    name: b.productName,
    short_name: b.shortName,
    description: `CRM ${b.name}`,
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: b.sidebarColor ?? "#111111",
    theme_color: b.sidebarColor ?? "#111111",
    lang: "pt-BR",
    icons,
  };
}
