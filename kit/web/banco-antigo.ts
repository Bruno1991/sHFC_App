/**
 * Dados que uma versão publicada antes do kit gravou no IndexedDB, lidos da única loja do banco. null = o banco não
 * existe (abrir o criaria: a criação é cancelada). Passado o prazo, é erro: um IndexedDB travado não pode deixar a tela
 * vazia para sempre.
 */
export function lerBancoAntigo<T>(nome: string, pedido: (loja: IDBObjectStore) => IDBRequest<T>, prazoMs = 8000): Promise<T | null> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    setTimeout(() => reject(new Error(`${nome}: o armazenamento não respondeu`)), prazoMs);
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
