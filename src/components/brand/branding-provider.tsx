"use client";
import { createContext, useContext } from "react";
import type { Branding } from "@/lib/branding/types";

const Ctx = createContext<Branding | null>(null);

export function BrandingProvider({ value, children }: { value: Branding; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Marca da organização; null fora do provedor (ex.: página offline) = identidade padrão. */
export function useBranding() {
  return useContext(Ctx);
}
