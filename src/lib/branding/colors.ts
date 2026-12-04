/** Cores da marca por organização: validação, contraste (WCAG) e variações derivadas. */
export const HEX = /^#[0-9a-f]{6}$/i;

function rgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
}
function toHex([r, g, b]: readonly number[]) {
  return `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
}
function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
/** Mistura com branco (amount > 0) ou preto (amount < 0). */
export function shade(hex: string, amount: number) {
  const target = amount > 0 ? 255 : 0;
  const t = Math.abs(amount);
  return toHex(rgb(hex).map((v) => v + (target - v) * t));
}

/** Botões usam texto branco sobre a cor principal: exige contraste mínimo de 3:1 (texto grande/negrito). */
export function primaryProblem(hex: string) {
  if (!HEX.test(hex)) return "Use o formato #RRGGBB";
  if (contrast(hex, "#ffffff") < 3) return "Cor muito clara: o texto branco dos botões ficaria ilegível. Escolha um tom mais escuro.";
  return null;
}
/** O menu lateral usa texto creme: exige contraste de 4,5:1. */
export function sidebarProblem(hex: string) {
  if (!HEX.test(hex)) return "Use o formato #RRGGBB";
  if (contrast(hex, "#f2efea") < 4.5) return "Cor muito clara para o menu lateral: o texto ficaria ilegível. Use um tom escuro.";
  return null;
}

/** Variáveis CSS que substituem a paleta padrão. Só cores já validadas entram aqui. */
export function brandCss(primary?: string | null, sidebar?: string | null) {
  const out: string[] = [];
  if (primary && !primaryProblem(primary)) {
    const light = shade(primary, 0.18);
    const dark = shade(primary, -0.18);
    out.push(`--brand-orange:${primary}`, `--brand-orange-light:${light}`, `--brand-orange-text:${dark}`, `--brand-gradient:linear-gradient(135deg, ${light} 0%, ${primary} 100%)`);
  }
  if (sidebar && !sidebarProblem(sidebar)) out.push(`--sidebar:${sidebar}`);
  return out.length ? `html:root{${out.join(";")}}` : "";
}
