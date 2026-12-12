/** Formatação comum aos módulos. Sem DOM. */

/** Dois dígitos: 7 → "07". */
const dois = (n: number): string => String(n).padStart(2, '0');

/** "11/12/2026 11:31" (hora do aparelho). */
export function dataHoraBR(d: Date): string {
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

/** "11-12-2026", para nome de arquivo; data ilegível: "sem-data". */
export function dataArquivo(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'sem-data' : `${dois(d.getDate())}-${dois(d.getMonth() + 1)}-${d.getFullYear()}`;
}

/** "1 foto" / "2 fotos". */
export function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}
