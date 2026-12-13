import { type FotoGravada, GRUPO_ATUAL, importarFotos } from '../comum/fotos';
import { STORAGE_KEY } from '../modulos/__ID__/storage';

/**
 * Traz o que a versão 1.0 gravou (formulário, histórico, fotos, tema): ela usava outras chaves e outros bancos. O
 * formato do estado é o mesmo, só com o número do WhatsApp a mais, que a leitura descarta.
 *
 * Tudo ou nada: qualquer falha lança erro com o antigo intacto, e main.ts pergunta antes de abrir o app sem ele. O
 * antigo só é apagado depois de o novo estar gravado no disco.
 */

const ANTIGAS = 'ermita_acionamento:';
const ANTIGA = `${ANTIGAS}v1`;
const BANCO_ESTADO = 'ermita_acionamento_estado';
const BANCO_FOTOS = 'ermita_acionamento';
const FEITO = 'ferramentas:acionamento:migrado';
/** IndexedDB travado não pode deixar a tela vazia para sempre. */
const PRAZO_MS = 8000;

/** Lê da única loja do banco. null = o banco não existe (abrir o criaria: a criação é cancelada). */
function ler<T>(nome: string, pedido: (loja: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    setTimeout(() => reject(new Error(`${nome}: o armazenamento não respondeu`)), PRAZO_MS);
    const abertura = indexedDB.open(nome);
    let nova = false;
    abertura.onupgradeneeded = () => {
      nova = true;
      abertura.transaction!.abort();
    };
    abertura.onerror = () => (nova ? resolve(null) : reject(abertura.error));
    abertura.onsuccess = () => {
      const db = abertura.result;
      const tx = db.transaction(db.objectStoreNames[0]!, 'readonly');
      const req = pedido(tx.objectStore(db.objectStoreNames[0]!));
      tx.oncomplete = () => {
        db.close();
        resolve(req.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

export async function migrar(): Promise<void> {
  if (localStorage.getItem(FEITO)) return;
  const local = localStorage.getItem(ANTIGA);
  // A cópia do IndexedDB vale se estiver à frente do localStorage ou se ele sumiu.
  const copia = await ler<{ seq: number; json: string } | undefined>(BANCO_ESTADO, (l) => l.get('v1'));
  const estado = copia && (local === null || copia.seq > (Number(localStorage.getItem(`${ANTIGA}:seq`)) || 0)) ? copia.json : local;
  const fotos = await ler<(Omit<FotoGravada, 'grupo'> & { grupo?: string })[]>(BANCO_FOTOS, (l) => l.getAll());

  if (fotos) await importarFotos(fotos.map((f) => ({ ...f, grupo: f.grupo ?? GRUPO_ATUAL })));
  if (estado) localStorage.setItem(STORAGE_KEY, estado);
  const estilo = localStorage.getItem(`${ANTIGAS}estilo`);
  if (estilo && estilo !== 'original') localStorage.setItem('ferramentas:estilo', estilo); // "original" não existe mais
  const tema = localStorage.getItem(`${ANTIGAS}theme`);
  if (tema) {
    localStorage.setItem('ferramentas:theme', tema);
    document.documentElement.dataset.theme = tema; // o <head> já leu o tema antes
  }
  localStorage.setItem(FEITO, '1');

  for (const k of Object.keys(localStorage)) if (k.startsWith(ANTIGAS)) localStorage.removeItem(k);
  if (typeof indexedDB !== 'undefined') for (const b of [BANCO_FOTOS, BANCO_ESTADO]) indexedDB.deleteDatabase(b);
}

/** Escolha da pessoa depois de uma falha: abre em branco e não tenta mais. O antigo continua no aparelho. */
export function desistir(): void {
  localStorage.setItem(FEITO, 'sem');
}
