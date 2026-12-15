import { showToast } from './feedback';
import { androidBridge } from './platform';

/** Link do WhatsApp com o texto, sem contato: o WhatsApp abre na escolha da conversa. */
export const linkWhatsApp = (texto: string): string => `https://wa.me/?text=${encodeURIComponent(texto)}`;

/**
 * Manda o texto para uma conversa. No APK vai pela lista de compartilhamento do Android (a WebView não tem
 * `navigator.share`); num hub antigo, sem esse método na ponte, pelo link do WhatsApp (sem o WhatsApp instalado, a
 * página web dele troca os emojis por "?"). No navegador, pela folha de compartilhamento do sistema ou pelo link.
 */
export async function compartilharTexto(texto: string): Promise<void> {
  if (androidBridge) {
    const erro = typeof androidBridge.compartilharTexto === 'function' ? androidBridge.compartilharTexto(texto) : androidBridge.abrirWhatsApp(linkWhatsApp(texto));
    if (erro) showToast(erro, 'error');
    return;
  }
  if (navigator.share) {
    try {
      await navigator.share({ text: texto });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') showToast('Não foi possível compartilhar.', 'error');
    }
    return;
  }
  window.open(linkWhatsApp(texto), '_blank', 'noopener');
}
