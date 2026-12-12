import { criarArmazem } from './armazem';
import { type Esquema, ID, INVALIDO, type Leitor, lista, montar, texto } from './esquema';

/**
 * Regras dos módulos de um formulário só (Acionamento, Diagnóstico de Transformador): o formulário aberto (`rascunho`),
 * os últimos finalizados (`historico`) e o original durante uma correção (`reaberta`). Sem DOM.
 */

/** Quantos registros ficam no histórico (o mais antigo sai, com as fotos dele). */
export const HISTORICO_KEPT = 10;

/** Formulário finalizado, no histórico: o PDF é montado dele quando pedido. */
export interface Registro<D> {
  /** Também o grupo das fotos dele no IndexedDB (fotos.ts). */
  id: string;
  dados: D;
  /** ISO do momento em que foi finalizado. */
  finalizadoEm: string;
  /** ISO do 1º "Baixar PDF"; '' = ainda não baixado (o histórico avisa). */
  baixadaEm: string;
  /** Quantas fotos foram junto. */
  fotos: number;
}

export interface Estado<D> {
  versao: 1;
  /** O formulário aberto, gravado a cada alteração. */
  rascunho: D;
  /** Os últimos finalizados, o mais recente primeiro (no máximo HISTORICO_KEPT). */
  historico: Registro<D>[];
  /** O original enquanto é corrigido pelo "Editar" ("Limpar" o devolve ao histórico como estava). */
  reaberta: Registro<D> | null;
}

/** O formulário de um módulo. */
export interface Formulario<D> {
  esquema: Esquema<D>;
  /** Em branco; `anterior` = o que saiu agora (para o que sobrevive ao Limpar, como o número do WhatsApp). */
  vazio: (anterior?: D) => D;
  estaVazio: (d: D) => boolean;
}

/** Data ISO válida (ilegível mostraria "NaN/NaN" no histórico e desordenaria o "Limpar" da correção). */
const DATA: Leitor<string> = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : INVALIDO);

export function criarRegistros<D>(chave: string, f: Formulario<D>) {
  const REGISTRO: Esquema<Registro<D>> = {
    id: ID,
    dados: (v) => montar(f.esquema, v) ?? INVALIDO,
    finalizadoEm: DATA,
    baixadaEm: texto,
    fotos: (v) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : 0),
  };
  const ESTADO: Esquema<Estado<D>> = {
    versao: (v) => (v === 1 ? 1 : INVALIDO),
    rascunho: (v) => montar(f.esquema, v) ?? f.vazio(),
    historico: (v) => lista(REGISTRO, v).slice(0, HISTORICO_KEPT),
    reaberta: (v) => montar(REGISTRO, v) ?? null,
  };
  const emptyData = (): Estado<D> => ({ versao: 1, rascunho: f.vazio(), historico: [], reaberta: null });

  return {
    ...criarArmazem<Estado<D>>(chave, (raw) => montar(ESTADO, raw), emptyData),
    emptyData,
    chave,

    /**
     * "Finalizar": o formulário vai para o topo do histórico (PDF ainda não baixado) e volta vazio. Devolve os grupos
     * de fotos que deixam de existir (o que saiu do histórico e a versão antiga do corrigido).
     */
    finalizarDados(d: Estado<D>, id: string, finalizadoEm: string, fotos: number): string[] {
      const antes = d.historico;
      d.historico = [{ id, dados: d.rascunho, finalizadoEm, baixadaEm: '', fotos }, ...antes].slice(0, HISTORICO_KEPT);
      const saiu = antes.filter((r) => !d.historico.includes(r)).map((r) => r.id);
      if (d.reaberta) saiu.push(d.reaberta.id);
      d.rascunho = f.vazio(d.rascunho);
      d.reaberta = null;
      return saiu;
    },

    /** "Limpar": o formulário volta vazio. Se era uma correção, o original volta ao histórico, no lugar dele pela data. */
    limparDados(d: Estado<D>): void {
      if (d.reaberta) d.historico = [...d.historico, d.reaberta].sort((a, b) => b.finalizadoEm.localeCompare(a.finalizadoEm)).slice(0, HISTORICO_KEPT);
      d.rascunho = f.vazio(d.rascunho);
      d.reaberta = null;
    },
  };
}

export function removerRegistro<D>(historico: readonly Registro<D>[], r: Registro<D>): Registro<D>[] {
  return historico.filter((x) => x.id !== r.id);
}

/** "Editar": o registro volta ao formulário e sai do histórico; o original fica guardado até finalizar ou limpar. */
export function reabrirDados<D>(d: Estado<D>, r: Registro<D>): void {
  d.rascunho = r.dados;
  d.historico = removerRegistro(d.historico, r);
  d.reaberta = r;
}

/**
 * Os ids citados no estado gravado, mesmo num formato que esta versão não entende (outra versão do módulo pode
 * entender): as fotos deles não são lixo.
 */
export function idsGravados(...jsons: (string | null | undefined)[]): string[] {
  return jsons.flatMap((json) => [...(json ?? '').matchAll(/"id":"([^"\\]+)"/g)].map((m) => m[1]!));
}

/** O que sairia do histórico se mais um fosse finalizado agora (para avisar se ainda não foi baixado). */
export function saiAoFinalizar<D>(d: Estado<D>): Registro<D> | undefined {
  return d.historico.length >= HISTORICO_KEPT ? d.historico[HISTORICO_KEPT - 1] : undefined;
}
