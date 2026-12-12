/**
 * Resumo do histórico de cada módulo, para o botão Histórico da tela inicial: só o rótulo e se o PDF foi baixado. O
 * registro inteiro fica com o módulo; a tela inicial não conhece o formato dele.
 */
export interface ItemResumo {
  rotulo: string;
  baixado: boolean;
}

const chave = (id: string) => `ferramentas:resumo:${id}`;

export function gravarResumo(id: string, itens: readonly ItemResumo[]): void {
  try {
    const json = JSON.stringify(itens);
    if (localStorage.getItem(chave(id)) !== json) localStorage.setItem(chave(id), json);
  } catch {
    // sem espaço: a tela inicial mostra o resumo anterior
  }
}

export function lerResumo(id: string): ItemResumo[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(chave(id)) ?? '[]');
    if (!Array.isArray(v)) return [];
    return v.filter((x): x is ItemResumo => !!x && typeof x.rotulo === 'string').map((x) => ({ rotulo: x.rotulo, baixado: x.baixado === true }));
  } catch {
    return [];
  }
}
