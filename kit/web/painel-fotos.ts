import { Camera, Images, type IconNode } from 'lucide';
import { btn, h, icon, secao } from './dom';
import { showToast } from './feedback';
import { type Foto, GRUPO_ATUAL, guardarFotos, listarFotos, removerFoto } from './fotos';
import { emParalelo, reduzirImagem } from './imagem';
import { androidBridge, base64ParaBlob, FOTO_PENDENTE_EVENT } from './platform';

/** Fotos por registro: o WhatsApp não aceita mais que isso de uma vez (RegrasEnvio.kt confere a mesma regra). */
const MAX_FOTOS = 30;
/** Fotos reduzidas ao mesmo tempo: mais que isso não acelera e falta memória no celular. */
const AO_MESMO_TEMPO = 2;

export interface PainelFotos {
  /** Cartão "Fotos" para a tela pôr onde quiser. */
  elemento: HTMLElement;
  /** Alguma foto escolhida ainda está sendo reduzida ou guardada. */
  ocupado: () => boolean;
  /** Quando todas as escolhidas até agora estiverem guardadas: finalizar antes disso as perderia. */
  prontas: () => Promise<void>;
}

/** Na grade fica só o endereço da miniatura: a foto inteira (o JPEG de 1600 px) segue no banco, não na memória. */
interface FotoNaTela {
  id: string;
  url: string;
}

/** Cartão das fotos do formulário aberto: tirar, anexar da galeria, miniaturas e remover. `signal` = a tela saiu. */
export function painelFotos(signal: AbortSignal, onFotos: (n: number) => void): PainelFotos {
  let fotos: FotoNaTela[] = [];
  const miniaturas = h('div', { class: 'thumbs', id: 'thumbs' });
  const info = h('p', { class: 'text-xs text-muted', id: 'fotoInfo', 'aria-live': 'polite' });

  // A grade usa a miniatura (poucos KB); foto antiga, sem miniatura, usa a própria foto.
  const naTela = (f: Foto): FotoNaTela => ({ id: f.id, url: URL.createObjectURL(f.miniatura ?? f.blob) });

  const miniatura = (f: FotoNaTela, i: number) =>
    h(
      'div',
      { class: 'thumb' },
      h('img', { src: f.url, alt: `Foto ${i + 1}`, decoding: 'async' }),
      h('button', { type: 'button', class: 'remover-foto', 'aria-label': `Remover foto ${i + 1}`, onClick: () => void remover(f) }, h('span', { 'aria-hidden': 'true' }, '✕')),
    );

  let preparando = { feitas: 0, total: 0 };
  function contar(): void {
    const { feitas, total } = preparando;
    info.textContent =
      total > 0 ? `Preparando fotos: ${feitas} de ${total}…` : fotos.length ? `${fotos.length} foto(s) anexada(s).` : 'Nenhuma foto anexada.';
    onFotos(fotos.length);
  }

  /** Redesenha a grade inteira (ao abrir e ao remover, que renumera); anexar só acrescenta a miniatura nova. */
  function desenhar(): void {
    // Os lugares das fotos ainda sendo preparadas continuam no fim da grade.
    miniaturas.replaceChildren(...fotos.map(miniatura), ...miniaturas.querySelectorAll('.thumb-preparando'));
    contar();
  }

  let pendentes = 0;
  let fila: Promise<void> = Promise.resolve();

  /** Uma seleção por vez, na ordem em que foram feitas. */
  function anexar(arquivos: Blob[]): void {
    pendentes++;
    fila = fila
      .then(() => guardar(arquivos))
      .catch(() => undefined)
      .finally(() => pendentes--);
  }

  /**
   * Reduz as fotos da seleção duas por vez e grava cada uma, na ordem da seleção, assim que fica pronta (enquanto as
   * próximas são reduzidas); antes, um lugar na grade marca que ela está a caminho.
   */
  async function guardar(arquivos: Blob[]): Promise<void> {
    let imagens = arquivos.filter((a) => a.type.startsWith('image/'));
    const vagas = Math.max(0, MAX_FOTOS - fotos.length);
    if (imagens.length > vagas) {
      showToast(`No máximo ${MAX_FOTOS} fotos.`, 'warning');
      imagens = imagens.slice(0, vagas);
    }
    if (!imagens.length || signal.aborted) return;
    const lugares = imagens.map(() => h('div', { class: 'thumb thumb-preparando', role: 'img', 'aria-label': 'Preparando foto' }));
    miniaturas.append(...lugares);
    preparando = { feitas: 0, total: imagens.length };
    contar();
    const reducoes = emParalelo(imagens, AO_MESMO_TEMPO, async (arquivo) => {
      const r = await reduzirImagem(arquivo);
      preparando.feitas++;
      if (!signal.aborted) contar();
      return r;
    });
    try {
      for (const [i, reducao] of reducoes.entries()) {
        const reduzida = await reducao;
        if (signal.aborted) return; // "Limpar" no meio: o resto não entra
        let foto: Foto;
        try {
          [foto] = (await guardarFotos([reduzida], GRUPO_ATUAL)) as [Foto];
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
        lugares[i]!.replaceWith(miniatura(nova, fotos.length - 1));
      }
    } finally {
      for (const l of lugares) l.remove(); // os que não viraram foto (já trocados, o remove não faz nada)
      preparando = { feitas: 0, total: 0 };
      if (!signal.aborted) contar();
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
    if (base64) anexar([base64ParaBlob(base64, 'image/jpeg')]);
  }

  function seletor(id: string, node: IconNode, texto: string, attrs: Record<string, string | boolean>): HTMLElement[] {
    const input = h('input', { type: 'file', id, accept: 'image/*', hidden: true, ...attrs });
    input.addEventListener('change', () => {
      anexar([...(input.files ?? [])]);
      input.value = '';
    });
    return [h('button', { type: 'button', class: btn('neutral'), onClick: () => input.click() }, icon(node, 'w-5 h-5 shrink-0'), texto), input];
  }

  desenhar();
  const carregadas = listarFotos(GRUPO_ATUAL)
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
    ocupado: () => pendentes > 0,
    prontas: () => carregadas.then(() => fila),
    elemento: secao(
      'Fotos',
      Camera,
      h('div', { class: 'grid grid-cols-2 gap-3' }, ...seletor('fotoCamera', Camera, 'Tirar foto', { capture: 'environment' }), ...seletor('fotoGaleria', Images, 'Anexar da galeria', { multiple: true })),
      miniaturas,
      info,
    ),
  };
}
