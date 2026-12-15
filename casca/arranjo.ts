import type { KeyValueStore } from 'kit-campo/armazem';

/**
 * Como a tela inicial mostra as ferramentas, escolhido no aparelho: lista ou grade, e a ordem. Sem escolha, vale a
 * ordem das publicações (`ordem` no app.json de cada app, como o Android já entrega). Sem DOM.
 */

export type Vista = 'lista' | 'grade';

const CHAVE_VISTA = 'ferramentas:inicio:vista';
const CHAVE_ORDEM = 'ferramentas:inicio:ordem';

export function lerVista(store: KeyValueStore): Vista {
  try {
    return store.getItem(CHAVE_VISTA) === 'grade' ? 'grade' : 'lista';
  } catch {
    return 'lista';
  }
}

export function gravarVista(store: KeyValueStore, v: Vista): void {
  try {
    store.setItem(CHAVE_VISTA, v);
  } catch {
    // sem espaço: vale só até fechar
  }
}

/** Ids na ordem escolhida ([] = a padrão). */
export function lerOrdem(store: KeyValueStore): string[] {
  try {
    const v: unknown = JSON.parse(store.getItem(CHAVE_ORDEM) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** `[]` volta à ordem padrão. */
export function gravarOrdem(store: KeyValueStore, ids: readonly string[]): void {
  try {
    store.setItem(CHAVE_ORDEM, JSON.stringify(ids));
  } catch {
    // sem espaço: vale só até fechar
  }
}

/** As escolhidas na ordem escolhida; as que não estão nela (instaladas depois) vêm no fim, na ordem padrão. */
export function ordenar<T extends { id: string }>(itens: readonly T[], ordem: readonly string[]): T[] {
  const pos = new Map(ordem.map((id, i) => [id, i]));
  const fim = ordem.length;
  return itens.map((m, i) => ({ m, i })).sort((a, b) => (pos.get(a.m.id) ?? fim) - (pos.get(b.m.id) ?? fim) || a.i - b.i).map(({ m }) => m);
}

/** Troca `id` de lugar com o vizinho (`passo` -1 sobe, +1 desce); na ponta, nada muda. */
export function mover(ids: readonly string[], id: string, passo: -1 | 1): string[] {
  const i = ids.indexOf(id);
  const j = i + passo;
  if (i < 0 || j < 0 || j >= ids.length) return [...ids];
  const out = [...ids];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}
