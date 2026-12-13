/** Leitura tipada dos dados salvos: cada tipo gravado tem um leitor por campo. Sem DOM. */

/** Valor que um leitor devolve quando o campo não serve: o item inteiro é descartado. */
export const INVALIDO = Symbol('inválido');

/** Lê um campo salvo e devolve o valor no formato atual (ou INVALIDO). */
export type Leitor<V> = (v: unknown) => V | typeof INVALIDO;

/**
 * Um leitor para cada campo do tipo, inclusive os opcionais, e nenhum a mais. Campo novo no tipo sem leitor aqui não
 * compila: se compilasse, seria descartado calado na primeira abertura (o app grava no formato atual ao abrir).
 */
export type Esquema<T> = { [K in keyof Required<T>]: Leitor<T[K]> };

/** Monta o objeto só com os campos do esquema; campo opcional lido como `undefined` fica de fora. */
export function montar<T>(esquema: Esquema<T>, raw: unknown): T | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Partial<Record<keyof T, unknown>> = {};
  for (const k of Object.keys(esquema) as (keyof T)[]) {
    const v = esquema[k]((raw as Partial<Record<keyof T, unknown>>)[k]);
    if (v === INVALIDO) return undefined;
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

/** Lista salva: cada item montado pelo esquema; o que não serve sai. */
export function lista<T>(esquema: Esquema<T>, raw: unknown): T[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    const v = montar(esquema, item);
    return v === undefined ? [] : [v];
  });
}

export const texto = (v: unknown): string => (typeof v === 'string' ? v : '');
export const ID: Leitor<string> = (v) => texto(v) || INVALIDO;
