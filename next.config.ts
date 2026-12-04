import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Envio de logos em Configurações → Marca (até 1 MB por arquivo, três arquivos).
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};

export default nextConfig;
