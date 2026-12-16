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

/** Data local de hoje em AAAA-MM-DD (o valor que o <input type="date"> espera), no fuso do aparelho. */
export function hojeISO(agora: Date = new Date()): string {
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
}

/** AAAA-MM-DD → DD/MM/AAAA, sem passar por Date (evita erro de fuso); outro formato fica como está. */
export function dataBR(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** Quebras de linha e espaços repetidos viram um espaço. */
export function umaLinha(texto: string): string {
  return texto.replace(/\s+/g, ' ').trim();
}

/** Em maiúsculas do português (Ç, acentos), sem espaços nas pontas; vazio vira `vazio` (no PDF, o travessão). */
export function maiusculas(texto: string, vazio = ''): string {
  return texto.trim().toLocaleUpperCase('pt-BR') || vazio;
}

/** Número de OS ou ocorrência para mostrar: o digitado, ou "S/N" (vazio ou só espaços). */
export function numeroOuSN(numero: string): string {
  return numero.trim() || 'S/N';
}

/** "(69) 9 9999-9999" com 11 dígitos, "(69) 9999-9999" com 10; outro tamanho fica como foi digitado. */
export function formatarTelefone(t: string): string {
  const d = t.replace(/\D/g, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d[2]} ${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t.trim();
}
