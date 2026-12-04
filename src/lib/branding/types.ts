export type Branding = {
  /** Nome da organização (aparece em documentos). */
  name: string;
  /** Nome do sistema (título da aba, PWA). */
  productName: string;
  shortName: string;
  primaryColor: string | null;
  sidebarColor: string | null;
  /** Logo para fundo claro. */
  logoUrl: string | null;
  /** Logo para fundo escuro (menu lateral). */
  logoNegativeUrl: string | null;
  /** Símbolo quadrado (menu recolhido, ícone). */
  symbolUrl: string | null;
  /** true quando a organização usa a identidade padrão da TESE. */
  isDefault: boolean;
};
