import type { FotoPdf } from './pdf-base';
/** Lado maior e qualidade das fotos anexadas (as mesmas do modelo original): leves para o WhatsApp e nítidas. */
const LADO_MAX = 1600;
const QUALIDADE = 0.8;
/** Miniatura da grade (cerca de 90 px na tela, nítida até 3x de densidade): poucos KB para decodificar. */
const LADO_MINIATURA = 270;
const QUALIDADE_MINIATURA = 0.7;

/** A foto reduzida, a miniatura e o tamanho dela (o PDF não precisa abrir a imagem para saber). */
export interface FotoReduzida {
  blob: Blob;
  miniatura?: Blob;
  largura?: number;
  altura?: number;
}

/** Tamanho que cabe em `lado` no lado maior, mantendo a proporção (nunca aumenta). */
export function caber(largura: number, altura: number, lado: number): { largura: number; altura: number } {
  const r = Math.min(1, lado / Math.max(largura, altura));
  return { largura: Math.max(1, Math.round(largura * r)), altura: Math.max(1, Math.round(altura * r)) };
}

type Fonte = CanvasImageSource & { width: number; height: number };

/**
 * Desenha `fonte` em `largura` × `altura` e gera o JPEG; devolve também a tela, para a miniatura sair dela (já pequena)
 * e não do original. `liberar` solta o bitmap da tela na hora (cada 1600 px ocupa ~10 MB).
 */
async function desenhar(fonte: Fonte, largura: number, altura: number, qualidade: number): Promise<{ jpeg: Blob | null; tela: Fonte; liberar: () => void }> {
  const tela = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(largura, altura) : Object.assign(document.createElement('canvas'), { width: largura, height: altura });
  const liberar = () => {
    tela.width = 0;
    tela.height = 0;
  };
  const ctx = tela.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) return { jpeg: null, tela, liberar };
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(fonte, 0, 0, largura, altura);
  const jpeg =
    tela instanceof HTMLCanvasElement
      ? await new Promise<Blob | null>((resolve) => tela.toBlob(resolve, 'image/jpeg', qualidade))
      : await tela.convertToBlob({ type: 'image/jpeg', quality: qualidade }).catch(() => null);
  return { jpeg, tela, liberar };
}

/** Abre a imagem: `createImageBitmap` decodifica fora da thread da tela (com a orientação da câmera); senão, `<img>`. */
async function abrir(arquivo: Blob): Promise<{ fonte: Fonte; fechar: () => void } | null> {
  try {
    const bmp = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
    return { fonte: bmp, fechar: () => bmp.close() };
  } catch {
    // formato (ou navegador) que o createImageBitmap não abre: tenta o <img>
  }
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { fonte: Object.assign(img, { width: img.naturalWidth, height: img.naturalHeight }), fechar: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}

/**
 * Reduz a foto para JPEG de no máximo 1600 px no lado maior e faz a miniatura da grade a partir dela, abrindo o original
 * uma vez só. Se não der para ler a imagem, devolve o arquivo como veio (sem miniatura: a grade usa a própria foto).
 */
export async function reduzirImagem(arquivo: Blob): Promise<FotoReduzida> {
  const aberta = await abrir(arquivo);
  if (!aberta) return { blob: arquivo };
  const grande = caber(aberta.fonte.width, aberta.fonte.height, LADO_MAX);
  const foto = await desenhar(aberta.fonte, grande.largura, grande.altura, QUALIDADE).finally(aberta.fechar);
  try {
    if (!foto.jpeg) return { blob: arquivo };
    const pequena = caber(grande.largura, grande.altura, LADO_MINIATURA);
    const mini = await desenhar(foto.tela, pequena.largura, pequena.altura, QUALIDADE_MINIATURA);
    mini.liberar();
    return { blob: foto.jpeg, miniatura: mini.jpeg ?? undefined, ...grande };
  } finally {
    foto.liberar();
  }
}

/**
 * Executa `tarefa` em cada item com no máximo `limite` ao mesmo tempo; devolve as promessas na ordem dos itens (cada
 * item começa quando termina o que está `limite` posições antes dele). Duas fotos por vez: cada uma aberta ocupa
 * dezenas de MB no celular.
 */
export function emParalelo<T, R>(itens: readonly T[], limite: number, tarefa: (item: T, i: number) => Promise<R>): Promise<R>[] {
  const promessas: Promise<R>[] = [];
  itens.forEach((item, i) => {
    const antes = promessas[i - limite]?.catch(() => undefined) ?? Promise.resolve();
    promessas.push(antes.then(() => tarefa(item, i)));
  });
  return promessas;
}

/**
 * JPEG pronto para o PDF (bytes + tamanho em px); null se a foto não for JPEG ou não der para ler. Com o tamanho
 * guardado junto da foto, a imagem não precisa ser aberta.
 */
export async function jpegParaPdf(blob: Blob, tamanho?: { largura?: number; altura?: number }): Promise<FotoPdf | null> {
  if (blob.type !== 'image/jpeg') return null; // reduzirImagem sempre entrega JPEG; só o que ele não conseguiu ler fica de fora
  let { largura, altura } = tamanho ?? {};
  if (!largura || !altura) {
    const aberta = await abrir(blob); // foto de antes do kit 1.0.11, sem o tamanho guardado
    if (!aberta) return null;
    ({ width: largura, height: altura } = aberta.fonte);
    aberta.fechar();
  }
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), largura, altura };
}
