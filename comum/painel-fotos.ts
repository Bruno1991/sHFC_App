import { Camera, Images, type IconNode } from 'lucide';
import { btn, h, icon } from './dom';
import { showToast } from './feedback';
import { type Foto, GRUPO_ATUAL, guardarFoto, listarFotos, removerFoto } from './fotos';
import { reduzirImagem } from './imagem';
import { androidBridge, base64ParaBlob, FOTO_PENDENTE_EVENT } from './platform';

/** Fotos por registro: o WhatsApp não aceita mais que isso de uma vez (RegrasEnvio.kt confere a mesma regra). */
const MAX_FOTOS = 30;

export interface PainelFotos {
  /** Cartão "Fotos" para a tela pôr onde quiser. */
  elemento: HTMLElement;
  blobs: () => Blob[];
}

interface FotoNaTela extends Foto {
  url: string;
}

/** Cartão das fotos do formulário aberto: tirar, anexar da galeria, miniaturas e remover. `signal` = a tela saiu. */
export function painelFotos(signal: AbortSignal, onFotos: (n: number) => void): PainelFotos {
  let fotos: FotoNaTela[] = [];
  const miniaturas = h('div', { class: 'thumbs', id: 'thumbs' });
  const info = h('p', { class: 'text-xs text-muted', id: 'fotoInfo', 'aria-live': 'polite' });

  const naTela = (f: Foto): FotoNaTela => ({ ...f, url: URL.createObjectURL(f.blob) });

  const miniatura = (f: FotoNaTela, i: number) =>
    h(
      'div',
      { class: 'thumb' },
      h('img', { src: f.url, alt: `Foto ${i + 1}` }),
      h('button', { type: 'button', class: 'remover-foto', 'aria-label': `Remover foto ${i + 1}`, onClick: () => void remover(f) }, h('span', { 'aria-hidden': 'true' }, '✕')),
    );

  function contar(): void {
    info.textContent = fotos.length ? `${fotos.length} foto(s) anexada(s).` : 'Nenhuma foto anexada.';
    onFotos(fotos.length);
  }

  /** Redesenha a grade inteira (ao abrir e ao remover, que renumera); anexar só acrescenta a miniatura nova. */
  function desenhar(): void {
    miniaturas.replaceChildren(...fotos.map(miniatura));
    contar();
  }

  async function anexar(arquivos: Blob[]): Promise<void> {
    for (const arquivo of arquivos) {
      if (!arquivo.type.startsWith('image/')) continue;
      if (fotos.length >= MAX_FOTOS) {
        showToast(`No máximo ${MAX_FOTOS} fotos.`, 'warning');
        break;
      }
      const blob = await reduzirImagem(arquivo);
      if (signal.aborted) return; // "Limpar" (ou Finalizar) no meio: o resto não entra
      let foto: Foto;
      try {
        foto = await guardarFoto(blob, GRUPO_ATUAL);
      } catch {
        showToast('Não foi possível guardar a foto no aparelho. Libere espaço e tente de novo.', 'error');
        return;
      }
      if (signal.aborted) {
        await removerFoto(foto.id).catch(() => undefined);
        return;
      }
      const nova = naTela(foto);
      fotos.push(nova);
      miniaturas.append(miniatura(nova, fotos.length - 1));
      contar();
    }
  }

  async function remover(f: FotoNaTela): Promise<void> {
    URL.revokeObjectURL(f.url);
    fotos = fotos.filter((x) => x.id !== f.id);
    desenhar();
    await removerFoto(f.id).catch(() => undefined);
  }

  /** Foto que a câmera entregou depois de o Android fechar e reabrir o app, sem ninguém esperando a resposta. */
  function pegarPendente(): void {
    const base64 = androidBridge?.fotoPendente();
    if (base64) void anexar([base64ParaBlob(base64, 'image/jpeg')]);
  }

  function seletor(id: string, node: IconNode, texto: string, attrs: Record<string, string | boolean>): HTMLElement[] {
    const input = h('input', { type: 'file', id, accept: 'image/*', hidden: true, ...attrs });
    input.addEventListener('change', () => {
      void anexar([...(input.files ?? [])]);
      input.value = '';
    });
    return [h('button', { type: 'button', class: btn('neutral'), onClick: () => input.click() }, icon(node), texto), input];
  }

  desenhar();
  void listarFotos(GRUPO_ATUAL)
    .then((salvas) => {
      if (signal.aborted) return;
      // As salvas vêm antes; as anexadas enquanto a lista não chegava (já gravadas, ids iguais) não se repetem.
      const naMemoria = new Set(fotos.map((f) => f.id));
      fotos = [...salvas.filter((f) => !naMemoria.has(f.id)).map(naTela), ...fotos];
      desenhar();
    })
    .catch(() => undefined)
    .finally(() => {
      if (!signal.aborted) pegarPendente();
    });
  window.addEventListener(FOTO_PENDENTE_EVENT, pegarPendente, { signal });
  signal.addEventListener('abort', () => {
    for (const f of fotos) URL.revokeObjectURL(f.url);
  });

  return {
    blobs: () => fotos.map((f) => f.blob),
    elemento: h(
      'section',
      { class: 'card p-5 space-y-4' },
      h('h2', { class: 'border-b border-fg/10 pb-3 font-extrabold text-fg text-base' }, 'Fotos'),
      h('div', { class: 'grid grid-cols-2 gap-3' }, ...seletor('fotoCamera', Camera, 'Tirar foto', { capture: 'environment' }), ...seletor('fotoGaleria', Images, 'Anexar da galeria', { multiple: true })),
      miniaturas,
      info,
    ),
  };
}
