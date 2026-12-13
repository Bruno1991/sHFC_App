/**
 * Fotos anexadas, guardadas no IndexedDB do aparelho (o localStorage não guarda imagens). Assim elas sobrevivem
 * quando o Android fecha o app em segundo plano (ao abrir a câmera ou o WhatsApp, por exemplo).
 *
 * Cada foto pertence a um grupo: `GRUPO_ATUAL` (o formulário aberto) ou o id de um registro do histórico. Finalizar
 * passa as fotos do formulário para o registro (`moverFotos`); "Editar" copia as dele para o formulário
 * (`copiarFotos`: a original fica intacta até a correção ser finalizada ou descartada).
 *
 * Sem IndexedDB (navegador restrito, teste de unidade) as fotos ficam num mapa em memória: valem até fechar o app,
 * como no modelo original.
 */

import { novoId } from './id';

export interface Foto {
  id: string;
  blob: Blob;
}

/** Grupo das fotos do formulário aberto. */
export const GRUPO_ATUAL = 'atual';

/** Um banco por módulo: a limpeza da abertura (`manterSoGrupos`) nunca alcança as fotos de outro. */
const BANCO = `ferramentas_fotos_${__MODULO__.id}`;
const LOJA = 'fotos';
const INDICE = 'grupo';

export interface FotoGravada extends Foto {
  grupo: string;
  /** Momento em que foi anexada: a lista volta nesta ordem. */
  ordem: number;
}

let conexao: Promise<IDBDatabase | null> | null = null;

function abrir(): Promise<IDBDatabase | null> {
  conexao ??= new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(BANCO, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(LOJA, { keyPath: 'id' }).createIndex(INDICE, INDICE);
      };
      req.onsuccess = () => {
        // O navegador pode fechar o banco por conta própria (pouco espaço): a próxima operação abre de novo.
        req.result.onclose = () => (conexao = null);
        resolve(req.result);
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return conexao;
}

/** Sem IndexedDB: o mesmo armazenamento, em memória. */
const memoria = new Map<string, FotoGravada>();

/** Executa as operações numa transação e espera ela gravar de verdade no disco. */
async function transacao(modo: IDBTransactionMode, op: (loja: IDBObjectStore) => void): Promise<void> {
  const db = await abrir();
  if (!db) return;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(LOJA, modo, { durability: 'strict' });
    op(tx.objectStore(LOJA));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('falha no IndexedDB'));
    tx.onabort = () => reject(tx.error ?? new Error('transação cancelada'));
  });
}

async function doGrupo(grupo: string): Promise<FotoGravada[]> {
  const db = await abrir();
  if (!db) return [...memoria.values()].filter((r) => r.grupo === grupo);
  let todos: FotoGravada[] = [];
  await transacao('readonly', (l) => {
    const req = l.index(INDICE).getAll(grupo);
    req.onsuccess = () => (todos = req.result as FotoGravada[]);
  });
  return todos;
}

let ultimaOrdem = 0;

/** Estritamente crescente, mesmo com várias fotos no mesmo milissegundo (galeria com seleção múltipla). */
function proximaOrdem(): number {
  ultimaOrdem = Math.max(Date.now(), ultimaOrdem + 1);
  return ultimaOrdem;
}

async function gravar(registros: readonly FotoGravada[]): Promise<void> {
  if (!(await abrir())) {
    for (const r of registros) memoria.set(r.id, r);
    return;
  }
  await transacao('readwrite', (l) => {
    for (const r of registros) l.put(r);
  });
}

/** Grava fotos prontas (dados de uma versão antiga), todas ou nenhuma. Falha se só houver a memória. */
export async function importarFotos(fotos: readonly FotoGravada[]): Promise<void> {
  if (!(await abrir())) throw new Error('sem IndexedDB para guardar as fotos');
  if (fotos.length) await gravar(fotos);
}

/** As fotos do grupo, na ordem em que foram anexadas. */
export async function listarFotos(grupo = GRUPO_ATUAL): Promise<Foto[]> {
  return (await doGrupo(grupo)).sort((a, b) => a.ordem - b.ordem).map(({ id, blob }) => ({ id, blob }));
}

export async function guardarFoto(blob: Blob, grupo = GRUPO_ATUAL): Promise<Foto> {
  const registro: FotoGravada = { id: novoId(), blob, grupo, ordem: proximaOrdem() };
  await gravar([registro]);
  return { id: registro.id, blob };
}

export async function removerFoto(id: string): Promise<void> {
  memoria.delete(id);
  await transacao('readwrite', (l) => l.delete(id));
}

/** Apaga todas as fotos do grupo (Limpar, excluir um registro do histórico). */
export async function limparFotos(grupo = GRUPO_ATUAL): Promise<void> {
  const ids = (await doGrupo(grupo)).map((r) => r.id);
  for (const id of ids) memoria.delete(id);
  if (ids.length) await transacao('readwrite', (l) => ids.forEach((id) => l.delete(id)));
}

/** Passa as fotos de um grupo para outro, na mesma ordem (Finalizar: do formulário para o registro). */
export async function moverFotos(de: string, para: string): Promise<void> {
  await gravar((await doGrupo(de)).map((r) => ({ ...r, grupo: para })));
}

/** Cópia das fotos de um grupo em outro, com ids novos ("Editar": o registro guardado fica como estava). */
export async function copiarFotos(de: string, para: string): Promise<void> {
  const origem = (await doGrupo(de)).sort((a, b) => a.ordem - b.ordem);
  await gravar(origem.map((r) => ({ ...r, id: novoId(), grupo: para, ordem: proximaOrdem() })));
}

/**
 * Apaga as fotos de grupos que o estado não conhece mais (o Android matou o app entre gravar as fotos e o estado, ou
 * entre gravar o estado e apagar as que saíram do histórico). Rodada na abertura, com o estado já lido.
 */
export async function manterSoGrupos(grupos: ReadonlySet<string>): Promise<void> {
  const db = await abrir();
  let todos: FotoGravada[] = [...memoria.values()];
  if (db) {
    await transacao('readonly', (l) => {
      const req = l.getAll();
      req.onsuccess = () => (todos = req.result as FotoGravada[]);
    });
  }
  const sobras = todos.filter((r) => !grupos.has(r.grupo)).map((r) => r.id);
  for (const id of sobras) memoria.delete(id);
  if (db && sobras.length) await transacao('readwrite', (l) => sobras.forEach((id) => l.delete(id)));
}
