import { ArrowUpDown, ChevronDown, ChevronRight, ChevronUp, Download, History, LayoutGrid, List, LoaderCircle } from 'lucide';
import { botaoDoTopo, btn, byId, h, icon } from 'kit-campo/dom';
import { closeModal, openModal, showToast } from 'kit-campo/feedback';
import { iniciar } from 'kit-campo/iniciar';
import { androidBridge, ATUALIZACAO_EVENT } from 'kit-campo/platform';
import { lerResumo } from 'kit-campo/resumo';
import { type Andamento, type EstadoModulo, lerEstado, tamanhoTexto } from 'kit-campo/update';
import { prenderVoltar } from 'kit-campo/voltar';
import { gravarOrdem, gravarVista, lerOrdem, lerVista, mover, ordenar, type Vista } from './arranjo';

/** Tela inicial: um cartão por ferramenta. Cada uma abre, se atualiza e guarda os dados sozinha. */

/**
 * As instaladas e as publicadas, segundo o Android, na ordem escolhida no aparelho (Organizar). No navegador não há
 * nenhuma: cada app roda no próprio repositório.
 */
const modulos = (): EstadoModulo[] => ordenar(lerEstado()?.modulos ?? [], lerOrdem(localStorage));

const pagina = (id: string) => `../m/${id}/index.html`;

/** Sendo baixados agora. */
const baixando = new Set<string>();

function atualizar(m: EstadoModulo): void {
  const erro = androidBridge!.atualizar(m.id);
  if (erro) {
    showToast(erro, 'error');
    return;
  }
  baixando.add(m.id);
  desenhar();
}

/** Ícone da ferramenta; não instalada, o de baixar. */
function figura(m: EstadoModulo, tamanho: string): HTMLElement {
  return m.versao
    ? h('img', { src: `../m/${m.id}/icone.png`, alt: '', class: `${tamanho} rounded-xl shrink-0` })
    : h('span', { class: `${tamanho} rounded-xl shrink-0 bg-fg/10 flex items-center justify-center text-muted` }, icon(Download, 'w-6 h-6'));
}

/** Lista: ícone ao lado, com a descrição. Grade: ícone em cima, só o nome e a versão (a coluna é estreita). */
function cartao(m: EstadoModulo, vista: Vista): HTMLElement {
  const grade = vista === 'grade';
  const versao = h('span', { class: 'block text-xs text-subtle mt-1', 'data-testid': `versao-${m.id}` }, `${grade ? '' : `${m.dono} · `}${m.versao ? `versão ${m.versao}` : 'não instalada'}`);
  const conteudo = grade
    ? [figura(m, 'size-16'), h('span', { class: 'min-w-0 text-center' }, h('span', { class: 'block font-extrabold text-fg text-sm leading-tight' }, m.nome), versao)]
    : [
        figura(m, 'size-14'),
        h('span', { class: 'flex-1 min-w-0' }, h('span', { class: 'block font-extrabold text-fg text-base leading-tight' }, m.nome), h('span', { class: 'block text-sm text-muted mt-1' }, m.descricao), versao),
      ];
  const caixa = grade ? 'flex flex-col items-center gap-3 p-4 h-full' : 'flex items-center gap-4 p-4';
  const ocupado = baixando.has(m.id);
  const acao = m.versao ? 'Atualizar para a' : 'Instalar a';
  return h(
    'li',
    { class: 'card overflow-hidden flex flex-col', 'data-modulo': m.id },
    m.versao
      ? h('a', { href: pagina(m.id), class: `${caixa} flex-1` }, conteudo, !grade && icon(ChevronRight, 'w-5 h-5 shrink-0 text-subtle'))
      : h('div', { class: `${caixa} flex-1` }, conteudo),
    m.nova &&
      h(
        'div',
        { class: 'px-4 pb-4' },
        h(
          'button',
          { type: 'button', class: `${btn('primary')} w-full`, disabled: ocupado, 'data-atualizar': m.id, onClick: () => atualizar(m) },
          icon(ocupado ? LoaderCircle : Download, ocupado ? 'w-4 h-4 animate-spin' : 'w-4 h-4'),
          ocupado
            ? grade ? 'Baixando...' : `Baixando a versão ${m.nova.versao}...`
            : grade ? `${m.versao ? 'Atualizar' : 'Instalar'} (${tamanhoTexto(m.nova)})` : `${acao} versão ${m.nova.versao} (${tamanhoTexto(m.nova)})`,
        ),
      ),
    m.exigeCasca && h('p', { class: 'px-4 pb-4 text-xs font-semibold text-accent-fg' }, 'Há uma versão nova desta ferramenta: atualize antes o Ferramentas de Campo.'),
  );
}

function desenhar(): void {
  const lista = modulos();
  const vista = lerVista(localStorage);
  byId('app').replaceChildren(
    lista.length
      ? h('ul', { class: vista === 'grade' ? 'grid grid-cols-2 gap-3' : 'space-y-4', id: 'modulos', 'data-vista': vista }, lista.map((m) => cartao(m, vista)))
      : h('p', { class: 'sobre-app text-sm text-muted text-center py-8' }, 'Nenhuma ferramenta instalada. Com internet, toque em "Procurar atualização".'),
  );
}

// --- Botões só da tela inicial: lista/grade e organizar (entre o Histórico e o Tema) ---------------------------------

/** Lugar para um botão do topo antes do Tema (os do kit já têm o lugar no index.html). */
function lugarNoTopo(id: string): HTMLElement {
  const slot = h('span', { id, class: 'size-11 shrink-0' });
  byId('estilo-toggle').before(slot);
  return slot;
}

let botaoVista: HTMLButtonElement;

/** O botão mostra a outra vista, a que o toque escolhe. */
function desenharBotaoVista(): void {
  const grade = lerVista(localStorage) === 'grade';
  const rotulo = grade ? 'Ver em lista' : 'Ver em grade';
  botaoVista.replaceChildren(icon(grade ? List : LayoutGrid, 'w-5 h-5'));
  botaoVista.setAttribute('aria-label', rotulo);
  botaoVista.title = rotulo;
}

function trocarVista(): void {
  gravarVista(localStorage, lerVista(localStorage) === 'grade' ? 'lista' : 'grade');
  desenharBotaoVista();
  desenhar();
}

/** Janela com as ferramentas e setas para subir e descer; vale na hora, e "Ordem padrão" volta à das publicações. */
function abrirOrganizar(): void {
  const lista = h('ul', { class: 'space-y-2', 'data-lista': 'organizar' });
  const mudar = (ids: string[], foco?: string) => {
    gravarOrdem(localStorage, ids);
    desenhar();
    desenharLista();
    if (foco) (lista.querySelector(`[data-mover="${foco}"]:not([disabled])`) as HTMLElement | null)?.focus();
  };
  function desenharLista(): void {
    const itens = modulos();
    const ids = itens.map((m) => m.id);
    const seta = (m: EstadoModulo, i: number, passo: -1 | 1) => {
      const ponta = passo < 0 ? i === 0 : i === itens.length - 1;
      const sobe = passo < 0;
      return h(
        'button',
        {
          type: 'button',
          class: `${btn('outline', 'icon')} text-fg`,
          'aria-label': `${sobe ? 'Subir' : 'Descer'} ${m.nome}`,
          'data-mover': `${m.id}:${sobe ? 'sobe' : 'desce'}`,
          disabled: ponta,
          onClick: () => mudar(mover(ids, m.id, passo), `${m.id}:${sobe ? 'sobe' : 'desce'}`),
        },
        icon(sobe ? ChevronUp : ChevronDown, 'w-5 h-5'),
      );
    };
    lista.replaceChildren(
      ...itens.map((m, i) =>
        h(
          'li',
          { class: 'painel flex items-center gap-3 p-2 rounded-xl border border-fg/10 bg-fg/[0.03]', 'data-ordem': m.id },
          figura(m, 'size-10'),
          h('span', { class: 'flex-1 min-w-0 font-bold text-fg text-sm leading-tight' }, m.nome),
          seta(m, i, -1),
          seta(m, i, 1),
        ),
      ),
    );
  }
  desenharLista();
  openModal('Organizar ferramentas', lista, [
    { label: 'Ordem padrão', variant: 'neutral', onClick: () => mudar([]) },
    { label: 'Pronto', variant: 'primary', onClick: closeModal },
  ]);
}

/** O que foi encerrado em cada ferramenta; tocar abre o histórico dela (baixar, abrir, compartilhar, editar, excluir). */
function abrirHistorico(): void {
  const grupos = modulos()
    .filter((m) => m.versao)
    .map((m) => ({ m, itens: lerResumo(m.id) }))
    .filter((g) => g.itens.length);
  const corpo = grupos.length
    ? h(
        'ul',
        { class: 'space-y-3', 'data-lista': 'historico' },
        grupos.map(({ m, itens }) => {
          const pendentes = itens.filter((i) => !i.baixado).length;
          return h(
            'li',
            null,
            h(
              'a',
              { href: `${pagina(m.id)}#historico`, class: 'flex items-center gap-3 p-3 rounded-xl border border-fg/10 bg-fg/[0.03]', 'data-historico': m.id },
              h('img', { src: `../m/${m.id}/icone.png`, alt: '', class: 'size-10 rounded-lg shrink-0' }),
              h(
                'span',
                { class: 'flex-1 min-w-0' },
                h('span', { class: 'block font-extrabold text-fg text-sm' }, m.nome),
                h('span', { class: 'block text-xs text-muted truncate' }, `Último: ${itens[0]!.rotulo}`),
                h('span', { class: `block text-xs ${pendentes ? 'font-bold text-accent-fg' : 'text-subtle'}` }, `${itens.length} no histórico${pendentes ? ` · ${pendentes} sem baixar o PDF` : ''}`),
              ),
              icon(ChevronRight, 'w-5 h-5 shrink-0 text-subtle'),
            ),
          );
        }),
      )
    : h('p', { class: 'text-sm text-muted text-center py-4' }, 'Nada encerrado ainda. O que você finalizar em cada ferramenta aparece aqui.');
  openModal('Histórico', corpo, [{ label: 'Fechar', variant: 'neutral', onClick: closeModal }]);
}

window.addEventListener(ATUALIZACAO_EVENT, (ev) => {
  const a = (ev as CustomEvent<Andamento>).detail;
  if (a.tipo === 'modulo') {
    baixando.delete(a.id);
    const nome = modulos().find((m) => m.id === a.id)?.nome ?? a.id;
    showToast(a.ok ? `${nome}: pronto, já na versão nova.` : a.erro || `Não foi possível atualizar: ${nome}.`, a.ok ? 'success' : 'error');
  }
  if (a.tipo !== 'casca') desenhar();
});

iniciar(() => {
  botaoDoTopo(byId('historico-toggle'), History, 'Histórico', abrirHistorico);
  botaoVista = botaoDoTopo(lugarNoTopo('vista-toggle'), LayoutGrid, 'Ver em grade', trocarVista);
  desenharBotaoVista();
  botaoDoTopo(lugarNoTopo('organizar-toggle'), ArrowUpDown, 'Organizar ferramentas', abrirOrganizar);
  prenderVoltar();
  desenhar();
});
