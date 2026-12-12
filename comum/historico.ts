import { Download, ExternalLink, History, type IconNode, Pencil, Share2, Trash2 } from 'lucide';
import { type Arquivo, canShareFiles, type Entrega, entregar } from './arquivos';
import { botaoDoTopo, btn, type BtnTom, byId, gradeBotoes, h, icon } from './dom';
import { closeModal, confirmModal, openModal, showToast } from './feedback';

/**
 * Histórico de PDFs, igual em todos os módulos (o desenho aprovado no Ferracine Prod): o botão do topo abre a janela e
 * cada item tem Baixar PDF, Abrir PDF, Compartilhar, Editar e Excluir (grade de duas colunas; Excluir ocupa a linha).
 */
export interface HistoricoProps<T> {
  /** Textos do módulo. */
  textos: {
    /** Botão do topo e título da janela com todos. */
    titulo: string;
    /** Título da janela que mostra só o item recém-encerrado. */
    encerrado: string;
    vazio: string;
    /** Por que Editar está desativado (aparece embaixo da lista). */
    editarBloqueado: string;
    excluir: { titulo: string; pergunta: (item: T) => string; feito: string };
  };
  itens: () => readonly T[];
  rotulo: (item: T) => string;
  baixado: (item: T) => boolean;
  /** Já há algo em preenchimento: "Editar" o perderia. */
  bloqueado: () => boolean;
  /** Pré-carrega o gerador de PDF (Abrir e Compartilhar precisam agir logo após o toque). */
  preparar: () => Promise<unknown>;
  /** Síncrono quando o gerador já veio: o compartilhamento do navegador ainda conta como resposta ao toque. */
  montarPdf: (item: T) => Arquivo | Promise<Arquivo>;
  /** Só "Baixar" marca: o Android não confirma o compartilhamento e abrir é só para ver. */
  marcarBaixado: (item: T) => void;
  editar: (item: T) => void;
  excluir: (item: T) => void;
}

export interface Historico<T> {
  /** Abre a janela com todos, ou só com `item` (o que acabou de ser encerrado). */
  abrir: (item?: T) => void;
}

export function criarHistorico<T extends object>(p: HistoricoProps<T>): Historico<T> {
  const compartilha = canShareFiles();
  /** Sendo entregues agora: toque duplo entrega uma vez só; os outros seguem livres. */
  const entregando = new Set<T>();
  /** Janela aberta por último: todos (undefined) ou só um. */
  let so: T | undefined;

  async function entregarPdf(item: T, modo: Entrega): Promise<void> {
    if (entregando.has(item)) return;
    entregando.add(item);
    try {
      const montado = p.montarPdf(item);
      const saiu = await entregar(montado instanceof Promise ? await montado : montado, modo);
      if (saiu && modo === 'download' && !p.baixado(item)) {
        p.marcarBaixado(item);
        document.querySelector('[role="dialog"] [data-lista="historico"]')?.replaceWith(lista());
      }
    } catch (error) {
      console.error('Erro ao gerar o PDF:', error);
      showToast('Não foi possível gerar o PDF.', 'error');
    } finally {
      entregando.delete(item);
    }
  }

  /** Depois de excluir, a janela com todos volta (mesmo vazia); a do item excluído, não. */
  function excluir(item: T): void {
    const voltar = so === undefined;
    const t = p.textos.excluir;
    confirmModal(t.titulo, t.pergunta(item), { label: 'Excluir', variant: 'danger' }, () => {
      p.excluir(item);
      showToast(t.feito, 'success');
      if (voltar) abrir();
    });
  }

  function lista(): HTMLElement {
    const itens = p.itens().filter((x) => so === undefined || x === so);
    if (!itens.length) return h('p', { class: 'text-sm text-muted', 'data-lista': 'historico' }, p.textos.vazio);
    const bloqueado = p.bloqueado();
    const botao = (tom: BtnTom, node: IconNode, texto: string, onClick: () => void, extra: Record<string, string | boolean> = {}) =>
      h('button', { type: 'button', class: btn(tom), onClick, ...extra }, icon(node), texto);
    return h(
      'div',
      { class: 'space-y-3', 'data-lista': 'historico' },
      itens.map((item) => {
        // Destrutiva, mas discreta: o destaque fica com "Baixar PDF"; confirma antes.
        const lixeira = botao('perigo', Trash2, 'Excluir', () => excluir(item));
        return h(
          'div',
          { class: 'space-y-2 border-t border-fg/10 pt-3 first:border-t-0 first:pt-0', 'data-testid': 'registro' },
          h(
            'p',
            { class: 'text-xs text-muted min-w-0 flex flex-wrap items-center gap-2' },
            p.rotulo(item),
            !p.baixado(item) && h('span', { class: 'text-[11px] font-bold px-2 py-0.5 rounded-md bg-rose-500/15 text-danger-fg' }, 'PDF não baixado'),
          ),
          gradeBotoes(
            [
              botao('primary', Download, 'Baixar PDF', () => void entregarPdf(item, 'download')),
              botao('neutral', ExternalLink, 'Abrir PDF', () => void entregarPdf(item, 'open')),
              ...(compartilha ? [botao('neutral', Share2, 'Compartilhar', () => void entregarPdf(item, 'share'))] : []),
              botao('neutral', Pencil, 'Editar', () => p.editar(item), bloqueado ? { disabled: true, title: p.textos.editarBloqueado } : {}),
              lixeira,
            ],
            new Set([lixeira]),
          ),
        );
      }),
      bloqueado && h('p', { class: 'text-xs text-muted' }, p.textos.editarBloqueado),
    );
  }

  function abrir(item?: T): void {
    void p.preparar().catch(() => undefined);
    so = item;
    openModal(item ? p.textos.encerrado : p.textos.titulo, lista(), [{ label: 'Fechar', variant: 'neutral', onClick: closeModal }]);
  }

  botaoDoTopo(byId('historico-toggle'), History, p.textos.titulo, () => abrir());
  // A tela inicial abre o módulo já no histórico (casca/main.ts).
  if (location.hash === '#historico') {
    history.replaceState(history.state, '', location.pathname);
    queueMicrotask(() => abrir());
  }
  return { abrir };
}
