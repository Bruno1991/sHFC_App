/**
 * Conexão com um IndexedDB, aberta no primeiro uso e reaproveitada. Sem IndexedDB (teste de unidade, navegador restrito)
 * ou com ele travado, `abrir` devolve null. O navegador pode fechar o banco por conta própria (pouco espaço): o próximo
 * uso abre de novo.
 */
export function conexao(nome: string, criar: (db: IDBDatabase) => void, aoFechar?: () => void): { abrir: () => Promise<IDBDatabase | null>; esquecer: () => void } {
  let aberta: Promise<IDBDatabase | null> | null = null;
  const esquecer = () => (aberta = null);
  const abrir = () =>
    (aberta ??= new Promise((resolve) => {
      try {
        if (typeof indexedDB === 'undefined') return resolve(null);
        const req = indexedDB.open(nome, 1);
        req.onupgradeneeded = () => criar(req.result);
        req.onsuccess = () => {
          req.result.onclose = () => {
            esquecer();
            aoFechar?.();
          };
          resolve(req.result);
        };
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    }));
  return { abrir, esquecer };
}
