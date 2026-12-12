import type { FotoPdf } from './pdf-base';
/** Lado maior e qualidade das fotos anexadas (as mesmas do modelo original): leves para o WhatsApp e nítidas. */
const LADO_MAX = 1600;
const QUALIDADE = 0.8;

/**
 * Reduz a foto para JPEG de no máximo 1600 px no lado maior (a orientação da câmera é respeitada pelo navegador).
 * Se não der para ler a imagem, devolve o arquivo como veio.
 */
export function reduzirImagem(arquivo: Blob): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(arquivo);
    img.onload = () => {
      let w = img.naturalWidth;
      let h = img.naturalHeight;
      if (Math.max(w, h) > LADO_MAX) {
        const r = LADO_MAX / Math.max(w, h);
        w = Math.round(w * r);
        h = Math.round(h * r);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d')?.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => {
        canvas.width = 0; // libera o bitmap da tela já (no celular, cada foto de 1600 px ocupa ~10 MB)
        resolve(b ?? arquivo);
      }, 'image/jpeg', QUALIDADE);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(arquivo);
    };
    img.src = url;
  });
}

/** JPEG pronto para o PDF (bytes + tamanho em px); null se a foto não for JPEG ou não der para ler. */
export async function jpegParaPdf(blob: Blob): Promise<FotoPdf | null> {
  if (blob.type !== 'image/jpeg') return null; // reduzirImagem sempre entrega JPEG; só o que ele não conseguiu ler fica de fora
  try {
    const bmp = await createImageBitmap(blob);
    const tamanho = { largura: bmp.width, altura: bmp.height };
    bmp.close();
    return { jpeg: new Uint8Array(await blob.arrayBuffer()), ...tamanho };
  } catch {
    return null;
  }
}
