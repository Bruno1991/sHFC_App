import { copiarTexto } from '../../comum/copiar';
import { showToast } from '../../comum/feedback';
import { androidBridge, blobToBase64 } from '../../comum/platform';
import type { Acionamento } from './domain/formulario';
import { montarMensagem } from './domain/mensagem';
import { linkWhatsApp } from './domain/whatsapp';

/** Texto (e fotos) para o WhatsApp, como no modelo original. */
export async function enviar(a: Readonly<Acionamento>, fotos: readonly Blob[], botao: HTMLButtonElement): Promise<void> {
  const msg = montarMensagem(a);
  if (fotos.length) {
    botao.disabled = true; // preparar as fotos leva um instante: evita o segundo toque mandar duas vezes
    try {
      if (await enviarComFotos(msg, fotos)) return;
    } finally {
      botao.disabled = false;
    }
  }
  const url = linkWhatsApp(msg, a.fone);
  if (androidBridge) {
    const erro = androidBridge.abrirWhatsApp(url);
    if (erro) showToast(erro, 'error');
  } else {
    window.open(url, '_blank');
  }
}

/**
 * Fotos e texto juntos pelo compartilhamento (o texto também vai para a área de transferência: se o app não o levar, é
 * só colar). true = resolvido aqui; false = segue só com o texto pelo link do WhatsApp.
 */
async function enviarComFotos(msg: string, fotos: readonly Blob[]): Promise<boolean> {
  if (androidBridge) {
    await copiarTexto(msg);
    const base64 = await Promise.all(fotos.map((f) => blobToBase64(f)));
    const erro = androidBridge.enviarFotos(msg, JSON.stringify(base64));
    if (erro) showToast(erro, 'error');
    else showToast('Escolha o contato ou grupo no WhatsApp. O texto também foi copiado.', 'info');
    return true;
  }
  const files = fotos.map((f, i) => new File([f], `foto-${i + 1}.jpg`, { type: 'image/jpeg' }));
  if (navigator.canShare?.({ files })) {
    await copiarTexto(msg);
    try {
      await navigator.share({ files, text: msg });
      showToast('Escolha o WhatsApp. O texto também foi copiado.', 'info');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') showToast('Não foi possível compartilhar as fotos.', 'error');
    }
    return true;
  }
  showToast('Este navegador não envia fotos direto. Anexe as fotos no WhatsApp.', 'warning');
  return false;
}
