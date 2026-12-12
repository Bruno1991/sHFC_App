import { h } from './dom';
import { showToast } from './feedback';
import { androidBridge, blobToBase64, SAVED_PREFIX } from './platform';

/** Entrega do PDF: baixar, abrir e compartilhar, pelo Android (APK) ou pelas APIs web (navegador). */

/** PDF pronto: baixar, abrir e compartilhar reaproveitam o mesmo Blob (e, no APK, o base64). */
export interface Arquivo {
  blob: Blob;
  fileName: string;
  base64?: string;
}
export type Entrega = 'download' | 'open' | 'share';
const PDF_MIME = 'application/pdf';

export function canShareFiles(): boolean {
  if (androidBridge) return true; // no APK, o compartilhamento é o do Android
  try {
    const probe = new File([''], 'x.pdf', { type: PDF_MIME });
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

const METODO = { download: 'saveFile', open: 'openFile', share: 'shareFile' } as const;

/** Devolve true quando o PDF saiu (baixado, aberto ou compartilhado). */
export async function entregar(pdf: Arquivo, modo: Entrega): Promise<boolean> {
  if (androidBridge) {
    pdf.base64 ??= await blobToBase64(pdf.blob);
    const r = androidBridge[METODO[modo]](pdf.base64, pdf.fileName, PDF_MIME);
    // saveFile: "salvo:<nome que ficou em Downloads>"; os outros: "" quando dá certo. Senão, a mensagem de erro.
    if (r.startsWith(SAVED_PREFIX)) showToast(`Salvo em Downloads: ${r.slice(SAVED_PREFIX.length)}`, 'success');
    else if (r) showToast(r, 'error');
    return !r || r.startsWith(SAVED_PREFIX);
  }
  if (modo === 'share') return compartilharWeb(pdf);
  const url = URL.createObjectURL(pdf.blob);
  setTimeout(() => URL.revokeObjectURL(url), 120_000);
  if (modo === 'open') {
    const aberto = !!window.open(url, '_blank');
    if (!aberto) showToast('O navegador bloqueou a abertura. Use "Baixar PDF" ou "Compartilhar".', 'warning');
    return aberto;
  }
  const a = h('a', { href: url, download: pdf.fileName, class: 'hidden' });
  document.body.append(a);
  a.click();
  a.remove();
  return true;
}

async function compartilharWeb(pdf: Arquivo): Promise<boolean> {
  try {
    await navigator.share({ files: [new File([pdf.blob], pdf.fileName, { type: PDF_MIME })], title: pdf.fileName });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return false; // fechou o compartilhamento
    console.error('Erro ao compartilhar PDF:', error);
    showToast('Não foi possível compartilhar. Use "Baixar PDF".', 'warning');
    return false;
  }
}
