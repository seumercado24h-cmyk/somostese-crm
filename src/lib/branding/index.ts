import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { productName as defaultProduct } from "@/config/brand";
import { HEX } from "./colors";
import type { Branding } from "./types";

const str = (v: unknown, max = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const url = (v: unknown) => {
  const s = str(v, 500);
  return s && /^https:\/\/|^http:\/\/(127\.0\.0\.1|localhost)/.test(s) ? s : null;
};

/** Marca da organização atual (pelo domínio ou pela instalação). Sem configuração, identidade TESE. */
export const getBranding = cache(async (): Promise<Branding> => {
  let raw: Record<string, unknown> = {};
  try {
    const host = ((await headers()).get("host") ?? "").split(":")[0].toLowerCase();
    const supabase = await createClient();
    const { data } = await supabase.rpc("public_branding", { p_host: host });
    if (data && typeof data === "object") raw = data as Record<string, unknown>;
  } catch {
    // Sem banco (build, offline): segue com a identidade padrão.
  }
  const primary = str(raw.primaryColor, 7);
  const sidebar = str(raw.sidebarColor, 7);
  const productName = str(raw.productName, 60);
  const logoUrl = url(raw.logoUrl);
  const logoNegativeUrl = url(raw.logoNegativeUrl);
  const symbolUrl = url(raw.symbolUrl);
  const isDefault = !productName && !logoUrl && !logoNegativeUrl && !primary && !sidebar;
  return {
    name: str(raw.name, 120) ?? "SOMOSTESE",
    productName: productName ?? defaultProduct,
    shortName: str(raw.shortName, 30) ?? (productName ? productName.slice(0, 30) : "TESE CRM"),
    primaryColor: primary && HEX.test(primary) ? primary : null,
    sidebarColor: sidebar && HEX.test(sidebar) ? sidebar : null,
    logoUrl,
    logoNegativeUrl,
    symbolUrl,
    isDefault,
  };
});
