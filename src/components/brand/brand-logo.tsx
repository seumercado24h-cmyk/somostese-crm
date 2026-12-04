import Image from "next/image";
import { brandAssets, brandName } from "@/config/brand";
import { cn } from "@/lib/utils";

type Props = {
  variant?: "horizontal" | "symbol";
  tone?: "default" | "negative";
  /** Altura em px. Mínimos da marca: 28 (horizontal) e 24 (símbolo). */
  height?: number;
  className?: string;
  priority?: boolean;
};

const MIN_HEIGHT = { horizontal: 28, symbol: 24 } as const;

/** Componente único do logo SOMOSTESE (seção 7.4). Sem distorção, recoloração ou efeitos. */
export function BrandLogo({ variant = "horizontal", tone = "default", height, className, priority }: Props) {
  const asset = brandAssets[variant][tone];
  const h = Math.max(height ?? MIN_HEIGHT[variant], MIN_HEIGHT[variant]);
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
