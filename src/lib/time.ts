/** Instante de N dias atrás em ISO (fora do componente, para manter a renderização pura). */
export function daysAgoIso(days: number) {
  return new Date(Date.now() - days * 864e5).toISOString();
}
