/** Telas de configuração do Android que o app abre. */
export type TelaConfiguracao = 'location' | 'app';

/**
 * Ponte com o APK (kit/android: WebView + Ponte.kt). No navegador ela não existe e o app usa as APIs web.
 * Na WebView não há download de blob, nova aba nem `navigator.share`: o PDF vai em base64 para o código nativo.
 * Métodos que devolvem texto: "" em caso de sucesso ou a mensagem de erro (saveFile: "salvo:<nome>" no sucesso).
 * A ponte é um contrato com módulos que se atualizam sem o APK: método novo exige subir `cascaMin` no app.json de
 * quem o usa, e método existente nunca muda de sentido nem sai.
 */
interface AndroidBridge {
  saveFile(base64: string, fileName: string, mime: string): string;
  openFile(base64: string, fileName: string, mime: string): string;
  shareFile(base64: string, fileName: string, mime: string): string;
  /** A localização do celular está ligada (a permissão do app é outra coisa). */
  isLocationEnabled(): boolean;
  openSettings(qual: TelaConfiguracao): void;
  /** Cor de fundo do tema (#rrggbb) e modo, para as barras do sistema acompanharem o app. */
  setSystemBars(color: string, dark: boolean): void;
  /** Abre um link https://wa.me/... */
  abrirWhatsApp(url: string): string;
  /**
   * Texto pela lista de compartilhamento do Android. Só nas cascas do kit 1.0.9 em diante (hub 1.0.7): quem usa confere se
   * existe e, num hub antigo, cai no `abrirWhatsApp`.
   */
  compartilharTexto?(texto: string): string;
  /** Fecha o app (APK separado, depois de "Salvar para continuar depois"). Só nas cascas do kit 1.0.11 em diante. */
  sair?(): void;
  /** Fotos (JSON com a lista de JPEGs em base64) + texto para o WhatsApp. */
  enviarFotos(texto: string, fotosJson: string): string;
  /** Foto da câmera que chegou depois de o Android reabrir o app: JPEG em base64, ou "". Entregue uma vez só. */
  fotoPendente(): string;
  /** Versões instaladas e disponíveis (JSON de `Estado`, update.ts). */
  estado(): string;
  /** Consulta as últimas Releases em segundo plano; a resposta chega por ATUALIZACAO_EVENT. */
  procurar(): void;
  /** Atualiza (ou instala) só um módulo, ou a casca ("casca" = o APK). O andamento chega por ATUALIZACAO_EVENT. */
  atualizar(id: string): string;
  /** A versão aberta do módulo funcionou: sem este aviso, o Android volta para a anterior. */
  pronto(id: string, versao: string): void;
}

export const ATUALIZACAO_EVENT = 'ferramentas-atualizacao';
export const FOTO_PENDENTE_EVENT = 'ferramentas-foto-pendente';

declare global {
  interface Window {
    FerramentasAndroid?: AndroidBridge;
    /** Chamada pelo voltar do Android (MainActivity) antes de navegar: true = a página tratou (fechou uma janela). */
    ferramentasBack?: () => boolean;
  }
}

export const androidBridge: AndroidBridge | undefined = globalThis.window?.FerramentasAndroid;

/** Aberto dentro do hub Ferramentas de Campo (false: no APK separado deste app ou no navegador). */
export const noHub: boolean = !!androidBridge && (JSON.parse(androidBridge.estado()) as { casca: { id: string } }).casca.id === 'casca';

/** Prefixo da resposta de sucesso de `saveFile` (RegrasArquivo.kt, SALVO). */
export const SAVED_PREFIX = 'salvo:';

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const CHUNK = 0x8000; // evita estourar a pilha do String.fromCharCode em arquivos grandes
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(binary);
}

export function base64ParaBlob(base64: string, type: string): Blob {
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length); // laço simples: a foto da câmera tem milhões de bytes
  for (let i = 0; i < bytes.length; i++) bytes[i] = binario.charCodeAt(i);
  return new Blob([bytes], { type });
}
