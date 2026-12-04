"use client";
import Image from "next/image";
import { brandAssets, brandName } from "@/config/brand";
import { cn } from "@/lib/utils";
import { useBranding } from "./branding-provider";

type Props = {
  variant?: "horizontal" | "symbol";
  tone?: "default" | "negative";
  /** Altura em px. Mínimos da marca: 28 (horizontal) e 24 (símbolo). */
  height?: number;
  className?: string;
  priority?: boolean;
};

const MIN_HEIGHT = { horizontal: 28, symbol: 24 } as const;

/**
 * Logo da organização. Sem marca própria configurada, usa o logo oficial SOMOSTESE (seção 7.4):
 * sem distorção, recoloração ou efeitos. Logos de revenda vêm de Configurações → Marca.
 */
export function BrandLogo({ variant = "horizontal", tone = "default", height, className, priority }: Props) {
  const b = useBranding();
  const h = Math.max(height ?? MIN_HEIGHT[variant], MIN_HEIGHT[variant]);

  if (b && !b.isDefault) {
    const horizontal = tone === "negative" ? b.logoNegativeUrl ?? b.logoUrl : b.logoUrl ?? b.logoNegativeUrl;
    const src = variant === "symbol" ? b.symbolUrl : horizontal;
    if (src) {
      // Logos enviados pelo cliente: proporção livre, limitada pela altura.
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={src} alt={b.name} style={{ height: h, width: "auto", maxWidth: variant === "symbol" ? h : h * 5 }} className={cn("select-none object-contain", className)} draggable={false} />;
    }
    // Sem símbolo (ou sem logo): inicial do nome na cor da marca.
    return (
      <span aria-label={b.name} role="img" style={{ height: h, minWidth: h, fontSize: h * 0.45 }}
        className={cn("inline-flex select-none items-center justify-center rounded-[var(--radius-control)] bg-primary px-2 font-bold text-primary-foreground", className)}>
        {variant === "symbol" ? b.name.slice(0, 1).toUpperCase() : b.name}
      </span>
    );
  }

  const asset = brandAssets[variant][tone];
  const w = Math.round((asset.width / asset.height) * h);
  return (
    <Image
      src={asset.src}
      width={w}
      height={h}
      alt={brandName}
      priority={priority}
      className={cn("select-none object-contain", className)}
      style={{ width: w, height: h }}
      draggable={false}
    />
  );
}
