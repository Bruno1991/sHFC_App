import { espelhoMaisNovo, type Gravacao, gravarEspelho } from './espelho';

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

/** `getItem` que não falha: sem acesso ao localStorage (navegador que bloqueia), null. */
export function lerChave(store: KeyValueStore, chave: string): string | null {
  try {
    return store.getItem(chave);
  } catch {
    return null;
  }
}

/** Onde fica o estado que não deu para ler (`guardarIlegivel`); '' = nenhum. */
export const chaveIlegivel = (chave: string): string => `${chave}:ilegivel`;

/** Quanto tempo a cópia do ilegível (e as fotos dela) fica: depois sai, ao abrir. */
export const PRAZO_ILEGIVEL = 30 * 24 * 3600 * 1000;

interface Armazem<T> {
  loadData(store: KeyValueStore, espelho?: Gravacao | null): T;
  saveData(store: KeyValueStore, data: T): boolean;
  lerSeq(store: KeyValueStore): number;
}

/**
 * Estado de um módulo: um JSON no localStorage (`chave`) e o espelho dele no IndexedDB (espelho.ts), os dois com o
 * número da gravação (`chave:seq`). `montarDados` devolve o estado no formato atual, ou undefined se não serve.
 */
export function criarArmazem<T>(chave: string, montarDados: (raw: unknown) => T | undefined, vazio: () => T): Armazem<T> {
  const chaveSeq = `${chave}:seq`;
  const chaveIlegivelEm = `${chaveIlegivel(chave)}:em`;
  /** Última gravação feita nesta abertura: a contagem não volta atrás nem com o localStorage fora do ar. */
  const contagem = new WeakMap<KeyValueStore, number>();

  function interpretar(json: string): T | null {
    try {
      return montarDados(JSON.parse(json)) ?? null;
    } catch {
      return null;
    }
  }

  /** Número da última gravação (0 = nenhuma ou ilegível). */
  function lerSeq(store: KeyValueStore): number {
    let gravado = 0;
    try {
      gravado = Number(store.getItem(chaveSeq)) || 0;
    } catch {
      // sem acesso ao localStorage: vale a contagem desta abertura
    }
    return Math.max(gravado, contagem.get(store) ?? 0);
  }

  /** Grava nos dois. Retorna false se o localStorage recusar (cota cheia); o espelho é gravado assim mesmo. */
  function saveData(store: KeyValueStore, data: T): boolean {
    const json = JSON.stringify(data);
    const seq = lerSeq(store) + 1;
    contagem.set(store, seq);
    gravarEspelho(chave, { seq, json });
    const gravar = () => {
      store.setItem(chave, json);
      store.setItem(chaveSeq, String(seq));
    };
    try {
      gravar();
      return true;
    } catch {
      // Sem espaço: o estado atual vale mais que a cópia do ilegível, que sai para dar lugar.
      try {
        if (!store.getItem(chaveIlegivel(chave))) return false;
        store.setItem(chaveIlegivel(chave), '');
        gravar();
        return true;
      } catch {
        return false;
      }
    }
  }

  /**
   * Dado que não deu para ler (corrompido ou de uma versão que esta não entende): fica numa chave à parte, porque a
   * primeira gravação depois de abrir passa por cima dele. Só um (o mais recente); sai se faltar espaço para o atual.
   */
  function guardarIlegivel(store: KeyValueStore, raw: string): void {
    try {
      if (store.getItem(chaveIlegivel(chave)) === raw) return;
      store.setItem(chaveIlegivel(chave), raw);
      store.setItem(chaveIlegivelEm, String(Date.now()));
    } catch {
      // sem espaço: não há o que fazer
    }
  }

  /**
   * A cópia sai depois de `PRAZO_ILEGIVEL` (as fotos dela deixam de ser guardadas). Cópia sem data (de antes dela)
   * começa a contar agora.
   */
  function vencerIlegivel(store: KeyValueStore): void {
    try {
      if (!store.getItem(chaveIlegivel(chave))) return;
      const em = Number(store.getItem(chaveIlegivelEm)) || 0;
      // Sem data, ou data no futuro (o relógio do celular voltou): conta de novo a partir de agora.
      if (!em || em > Date.now()) store.setItem(chaveIlegivelEm, String(Date.now()));
      else if (Date.now() - em > PRAZO_ILEGIVEL) store.setItem(chaveIlegivel(chave), '');
    } catch {
      // sem acesso ou sem espaço: fica para a próxima abertura
    }
  }

  /**
   * Lê o estado salvo; ausente vira vazio, e corrompido também (guardado à parte, `guardarIlegivel`). Se o formato
   * mudou, grava já no atual.
   * `espelho` (lido ANTES: gravar primeiro passaria por cima dele) vale se for mais novo que o localStorage (o Chrome
   * grava em disco com atraso e o Android pode ter matado o app) ou se o localStorage sumiu ou está ilegível.
   */
  function loadData(store: KeyValueStore, espelho: Gravacao | null = null): T {
    const raw = lerChave(store, chave); // sem acesso ao localStorage: sobra o espelho
    const data = raw === null ? null : interpretar(raw);
    // Ilegível fica guardado antes de qualquer gravação, também quando a cópia do IndexedDB é que volta.
    if (raw !== null && !data) guardarIlegivel(store, raw);
    else vencerIlegivel(store);
    const recuperado = espelho && (!data || espelhoMaisNovo(lerSeq(store), espelho)) ? interpretar(espelho.json) : null;
    if (espelho && recuperado) {
      contagem.set(store, espelho.seq); // a próxima gravação continua a contagem do espelho
      saveData(store, recuperado);
      return recuperado;
    }
    if (!data) return vazio();
    if (JSON.stringify(data) !== raw) saveData(store, data);
    return data;
  }

  return { loadData, saveData, lerSeq };
}
