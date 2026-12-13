import { GRUPO_ATUAL, guardarFoto, limparFotos } from '../comum/fotos';
import { STORAGE_KEY } from '../modulos/__ID__/storage';

/**
 * Traz o que a versão 1.0 gravou (formulário, histórico, fotos, tema): ela usava outras chaves e outros bancos. O
 * formato do estado é o mesmo, só com o número do WhatsApp a mais, que a leitura descarta. Roda até dar certo uma vez.
 */

const ANTIGA = 'ermita_acionamento:v1';
const BANCO_ESTADO = 'ermita_acionamento_estado';
const BANCO_FOTOS = 'ermita_acionamento';
const FEITO = 'ferramentas:acionamento:migrado';

/** Só se já existe: abrir um banco que não existe o criaria, então a criação é cancelada. */
function abrirExistente(nome: string): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    const req = indexedDB.open(nome);
    let nova = false;
    req.onupgradeneeded = () => {
      nova = true;
      req.transaction!.abort();
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => (nova ? resolve(null) : reject(req.error));
  });
}

async function ler<T>(nome: string, pedido: (loja: IDBObjectStore) => IDBRequest): Promise<T | null> {
  const db = await abrirExistente(nome);
  if (!db) return null;
  try {
    const loja = db.objectStoreNames[0];
    if (!loja) return null;
    return await new Promise<T>((resolve, reject) => {
      const req = pedido(db.transaction(loja, 'readonly').objectStore(loja));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

/** O estado mais novo: o do localStorage ou a cópia do IndexedDB, se ela tiver número maior. */
async function estadoAntigo(): Promise<string | null> {
  const local = localStorage.getItem(ANTIGA);
  const copia = await ler<{ seq: number; json: string } | undefined>(BANCO_ESTADO, (l) => l.get('v1')).catch(() => null);
  return copia && (local === null || copia.seq > (Number(localStorage.getItem(`${ANTIGA}:seq`)) || 0)) ? copia.json : local;
}

interface FotoAntiga {
  blob: Blob;
  grupo?: string;
  ordem: number;
}

/** `comFormulario`: falso numa segunda tentativa (o formulário aberto já é outro; as fotos antigas não são dele). */
async function trazerFotos(comFormulario: boolean): Promise<void> {
  const fotos = (await ler<FotoAntiga[]>(BANCO_FOTOS, (l) => l.getAll())) ?? [];
  const grupos = new Map<string, FotoAntiga[]>();
  for (const f of fotos.sort((a, b) => a.ordem - b.ordem)) {
    const grupo = f.grupo ?? GRUPO_ATUAL;
    if (grupo !== GRUPO_ATUAL || comFormulario) grupos.set(grupo, [...(grupos.get(grupo) ?? []), f]);
  }
  for (const [grupo, lista] of grupos) {
    await limparFotos(grupo); // sobra de uma tentativa interrompida no meio
    for (const f of lista) await guardarFoto(f.blob, grupo);
  }
}

export async function migrar(): Promise<void> {
  if (localStorage.getItem(FEITO)) return;
  const primeira = localStorage.getItem(STORAGE_KEY) === null;
  const estado = primeira ? await estadoAntigo() : null;
  let completo = true;
  try {
    await trazerFotos(primeira);
  } catch (erro) {
    completo = false; // o banco antigo fica: tenta de novo na próxima abertura
    console.error('Fotos da versão 1.0:', erro);
  }
  if (estado) localStorage.setItem(STORAGE_KEY, estado);
  if (primeira) {
    for (const k of ['theme', 'estilo']) {
      const v = localStorage.getItem(`ermita_acionamento:${k}`);
      if (v && v !== 'original') localStorage.setItem(`ferramentas:${k}`, v); // o tema "original" não existe mais
    }
    // O <head> já leu o tema antes de ele ser trazido.
    const tema = localStorage.getItem('ferramentas:theme');
    if (tema) document.documentElement.dataset.theme = tema;
  }
  if (!completo) return;
  localStorage.setItem(FEITO, '1');
  if (typeof indexedDB !== 'undefined') for (const b of [BANCO_FOTOS, BANCO_ESTADO]) indexedDB.deleteDatabase(b);
}
