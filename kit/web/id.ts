/** Id único. randomUUID só existe em contexto seguro (https/localhost); no teste pela rede local cai no fallback. */
export function novoId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
