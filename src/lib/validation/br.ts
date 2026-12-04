/** Validações de documentos e formatos brasileiros. */

export const onlyDigits = (v: string) => v.replace(/\D/g, "");

export function isValidCnpj(value: string) {
  const c = onlyDigits(value);
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const calc = (len: number) => {
    const weights = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = weights.reduce((acc, w, i) => acc + Number(c[i]) * w, 0);
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(c[12]) && calc(13) === Number(c[13]);
}

export function isValidCpf(value: string) {
  const c = onlyDigits(value);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  const calc = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(c[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(c[9]) && calc(10) === Number(c[10]);
}

export function formatCnpj(v: string | null | undefined) {
  const c = onlyDigits(v ?? "");
  return c.length === 14 ? c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : (v ?? "");
}

export function formatCpf(v: string | null | undefined) {
  const c = onlyDigits(v ?? "");
  return c.length === 11 ? c.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4") : (v ?? "");
}

export function formatPhone(v: string | null | undefined) {
  const c = onlyDigits(v ?? "");
  if (c.length === 11) return c.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
  if (c.length === 10) return c.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3");
  return v ?? "";
}

export function formatCep(v: string | null | undefined) {
  const c = onlyDigits(v ?? "");
  return c.length === 8 ? c.replace(/^(\d{5})(\d{3})$/, "$1-$2") : (v ?? "");
}

/** Link para conversa no WhatsApp (número brasileiro com DDD). */
export function whatsappLink(v: string | null | undefined) {
  const c = onlyDigits(v ?? "");
  if (c.length < 10) return null;
  return `https://wa.me/${c.startsWith("55") && c.length > 11 ? c : `55${c}`}`;
}

export const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"] as const;
