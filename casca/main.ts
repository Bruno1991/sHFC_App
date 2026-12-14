import { ChevronRight, Download, History, LoaderCircle } from 'lucide';
import { botaoDoTopo, btn, byId, h, icon } from 'kit-campo/dom';
import { closeModal, openModal, showToast } from 'kit-campo/feedback';
import { iniciar } from 'kit-campo/iniciar';
import { androidBridge, ATUALIZACAO_EVENT } from 'kit-campo/platform';
import { lerResumo } from 'kit-campo/resumo';
import { type Andamento, type EstadoModulo, lerEstado, tamanhoTexto } from 'kit-campo/update';
import { prenderVoltar } from 'kit-campo/voltar';

/** Tela inicial: um cartão por ferramenta. Cada uma abre, se atualiza e guarda os dados sozinha. */

/** As instaladas e as publicadas, segundo o Android. No navegador não há nenhuma: cada app roda no próprio repositório. */
const modulos = (): EstadoModulo[] => lerEstado()?.modulos ?? [];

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

function cartao(m: EstadoModulo): HTMLElement {
  const conteudo = [
    m.versao
      ? h('img', { src: `../m/${m.id}/icone.png`, alt: '', class: 'size-14 rounded-xl shrink-0' })
      : h('span', { class: 'size-14 rounded-xl shrink-0 bg-fg/10 flex items-center justify-center text-muted' }, icon(Download, 'w-6 h-6')),
    h(
      'span',
      { class: 'flex-1 min-w-0' },
      h('span', { class: 'block font-extrabold text-fg text-base leading-tight' }, m.nome),
      h('span', { class: 'block text-sm text-muted mt-1' }, m.descricao),
      h('span', { class: 'block text-xs text-subtle mt-1', 'data-testid': `versao-${m.id}` }, `${m.dono} · ${m.versao ? `versão ${m.versao}` : 'não instalada'}`),
    ),
  ];
  const ocupado = baixando.has(m.id);
  const acao = m.versao ? 'Atualizar para a' : 'Instalar a';
  return h(
    'li',
    { class: 'card overflow-hidden', 'data-modulo': m.id },
    m.versao
      ? h('a', { href: pagina(m.id), class: 'flex items-center gap-4 p-4' }, conteudo, icon(ChevronRight, 'w-5 h-5 shrink-0 text-subtle'))
      : h('div', { class: 'flex items-center gap-4 p-4' }, conteudo),
    m.nova &&
      h(
        'div',
        { class: 'px-4 pb-4' },
        h(
          'button',
          { type: 'button', class: `${btn('primary')} w-full`, disabled: ocupado, 'data-atualizar': m.id, onClick: () => atualizar(m) },
          icon(ocupado ? LoaderCircle : Download, ocupado ? 'w-4 h-4 animate-spin' : 'w-4 h-4'),
          ocupado ? `Baixando a versão ${m.nova.versao}...` : `${acao} versão ${m.nova.versao} (${tamanhoTexto(m.nova)})`,
        ),
      ),
    m.exigeCasca && h('p', { class: 'px-4 pb-4 text-xs font-semibold text-accent-fg' }, 'Há uma versão nova desta ferramenta: atualize antes o Ferramentas de Campo.'),
  );
}

function desenhar(): void {
  const lista = modulos();
  byId('app').replaceChildren(
    lista.length
      ? h('ul', { class: 'space-y-4', id: 'modulos' }, lista.map(cartao))
      : h('p', { class: 'sobre-app text-sm text-muted text-center py-8' }, 'Nenhuma ferramenta instalada. Com internet, toque em "Procurar atualização".'),
  );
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

// Ao voltar de uma ferramenta, o Android pode mostrar a lista como estava na memória: o tema trocado lá não apareceria.
window.addEventListener('pageshow', (ev) => {
  if (ev.persisted) location.reload();
});

iniciar(() => {
  botaoDoTopo(byId('historico-toggle'), History, 'Histórico', abrirHistorico);
  prenderVoltar();
  desenhar();
});
