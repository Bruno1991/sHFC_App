import { Activity, CheckCircle2, Copy, Eraser, Gauge, type IconNode, Zap } from 'lucide';
import type { TelaProps } from '../../comum/app-registros';
import { copiarTexto } from '../../comum/copiar';
import { btn, BTN_PRIMARY_LG, byId, CALLOUT, gradeBotoes, h, icon, inputAttrs, marcarFaltando } from '../../comum/dom';
import { showToast } from '../../comum/feedback';
import { dataHoraBR } from '../../comum/texto';
import {
  type AjusteTensao,
  type Carregamento,
  type Classe,
  CLASSES,
  type Classificacao,
  diagnosticar,
  fasesTexto,
  kvaTexto,
  type Medicao,
  num,
  ORDEM_CLASSES,
  recomendacaoTexto,
  redistribuicaoTexto,
  repotencializacaoLinhas,
  rotuloClasse,
  simulacaoLinhas,
  textoDiagnostico,
} from './calculo';
import { camposDe, type Campo, estaVazio, identificacao, invalidos, medicao, type Medicoes, temMedida, trocarClasse } from './medicoes';

/** Situação do valor: selo sólido com texto branco (texto colorido não tem contraste em todo tema). */
type Situacao = 'ok' | 'atencao' | 'erro';
const SELO: Record<Situacao, string> = { ok: 'bg-ok text-white', atencao: 'bg-warn text-white', erro: 'bg-rose-600 text-white' };
const SITUACAO: Record<Classificacao, Situacao> = { ADEQUADA: 'ok', PRECÁRIA: 'atencao', CRÍTICA: 'erro' };
const PAINEL = 'bg-fg/[0.03] border border-fg/10 rounded-xl';

/** Número grande com legenda; com `situacao`, o valor vai num selo colorido. */
function kpi(valor: string, legenda: string, situacao?: Situacao, testid?: string): HTMLElement {
  const cls = situacao ? `inline-block px-2 py-0.5 rounded-lg ${SELO[situacao]}` : 'text-fg';
  return h(
    'div',
    { class: `${PAINEL} p-3 min-w-0 space-y-1` },
    h('p', { class: 'text-xl font-extrabold leading-tight break-words' }, h('span', { class: `max-w-full ${cls}`, 'data-testid': testid ?? null }, valor)),
    h('p', { class: 'text-xs font-medium text-muted' }, legenda),
  );
}

function secao(titulo: string, node: IconNode, ...filhos: (HTMLElement | false | null)[]): HTMLElement {
  return h(
    'section',
    { class: 'card p-5 space-y-4' },
    h('h2', { class: 'flex items-center gap-2 border-b border-fg/10 pb-3 font-extrabold text-fg text-base' }, icon(node, 'w-5 h-5 text-brand-fg'), titulo),
    ...filhos,
  );
}

/** Linhas "Rótulo: valor". */
function linhas(pares: [string, string][]): HTMLElement {
  return h(
    'dl',
    { class: 'text-sm divide-y divide-fg/5' },
    pares.map(([r, v]) =>
      h(
        'div',
        { class: 'flex items-baseline justify-between gap-4 py-2' },
        h('dt', { class: 'text-subtle text-xs shrink-0' }, r),
        h('dd', { class: 'font-bold text-fg text-right break-words min-w-0' }, v),
      ),
    ),
  );
}

const falta = (texto: string) => h('p', { class: 'text-sm text-muted' }, texto);

function blocoCarregamento(m: Medicao, c: Carregamento): HTMLElement {
  return h(
    'div',
    { class: 'space-y-4' },
    kpi(`${num(c.percentual)}%`, 'Carregamento (maior fase ÷ nominal)', c.sobrecarga ? 'erro' : 'ok', 'trafo-carregamento'),
    h('div', { class: 'grid grid-cols-2 gap-3' }, kpi(fasesTexto(c.maisCarregadas), 'Mais carregada'), kpi(fasesTexto(c.menosCarregadas), 'Menos carregada')),
    linhas([
      ['Corrente nominal', `${num(c.nominal)} A`],
      ['Corrente crítica', `${num(c.maior)} A`],
      ['Neutro', c.neutro === null ? '—' : `${num(c.neutro)} A`],
      ['Redistribuição', redistribuicaoTexto(c)],
    ]),
    h(
      'div',
      { class: `${PAINEL} p-4 space-y-1`, 'data-testid': 'trafo-repotencializacao' },
      h('p', { class: 'text-xs font-extrabold uppercase tracking-widest text-accent-fg' }, 'Repotencialização'),
      repotencializacaoLinhas(m, c).map((l) => h('p', { class: 'text-sm font-bold text-fg' }, l)),
    ),
  );
}

/** Classificação, média, faixa, recomendação e simulação de TAP de uma leitura (fase-neutro ou fase-fase). */
function blocoTensao(t: AjusteTensao, tipo: 'fase-neutro' | 'fase-fase', testid: string): HTMLElement {
  const quais = t.fases.length === 1 ? `só ${tipo === 'fase-neutro' ? 'a fase ' : ''}${t.fases[0]}` : t.fases.join(', ');
  return h(
    'div',
    { class: 'space-y-4' },
    kpi(t.classificacao, `Classificação ${tipo} (PRODIST)`, SITUACAO[t.classificacao], `${testid}-classificacao`),
    kpi(`${num(t.media)} V`, `Tensão média ${tipo} (${quais})`),
    linhas([
      ['Faixa adequada', `${t.adequada.join(' a ')} V`],
      ['Recomendação', recomendacaoTexto(t)],
    ]),
    t.simulacao.length
      ? h(
          'ul',
          { class: `${PAINEL} p-4 space-y-1 text-sm font-bold text-fg`, 'data-testid': `${testid}-simulacao` },
          simulacaoLinhas(t).map((l) => h('li', null, l)),
        )
      : falta('Tensão dentro da faixa adequada.'),
  );
}

/** Medições, resultado, fotos e ações. A digitação só grava e refaz o resultado; trocar a classe refaz os campos. */
export function trafoScreen(p: TelaProps<Medicoes>): HTMLElement {
  let d: Medicoes = structuredClone(p.inicial);
  /** Já tocou em "Calcular": o resultado acompanha cada alteração. Corrigindo um do histórico, já abre com ele. */
  let calculado = p.reaberta !== null;

  const campos = h('div', { class: 'space-y-4' });
  // scroll-mt: ao rolar até o resultado, o título não fica embaixo da barra fixa do topo.
  const resultado = h('div', { id: 'resultado-trafo', class: 'space-y-6 scroll-mt-24 empty:hidden', 'aria-live': 'polite' });

  function mudou(): void {
    p.onChange(structuredClone(d));
    desenharResultado();
  }

  const campo = (c: Campo) =>
    h(
      'div',
      null,
      h('label', { for: c.id, class: 'lbl' }, c.rotulo),
      h('input', {
        id: c.id,
        class: 'field',
        type: 'text',
        autocomplete: 'off',
        ...inputAttrs('decimal'),
        value: c.ler(d),
        placeholder: c.exemplo ? `Ex.: ${c.exemplo}` : '',
        onInput: (ev) => {
          c.gravar(d, (ev.target as HTMLInputElement).value);
          mudou();
        },
      }),
    );

  function desenharCampos(): void {
    const doGrupo = (g: Campo['grupo']) => h('div', { class: 'grid grid-cols-2 gap-3' }, camposDe(d.classe).filter((c) => c.grupo === g).map(campo));
    const legenda = (t: string) => h('p', { class: 'text-xs font-bold text-muted' }, t);
    campos.replaceChildren(
      legenda('Correntes'),
      doGrupo('corrente'),
      legenda('Tensões fase-neutro'),
      doGrupo('tensao'),
      legenda('Tensões fase-fase (opcional)'),
      doGrupo('tensaoFF'),
    );
  }

  const selKva = h('select', { id: 'trafo-kva', class: 'field', onChange: () => { d.kva = Number(selKva.value); mudou(); } });
  const desenharKvas = () => selKva.replaceChildren(...CLASSES[d.classe].kvas.map((k) => h('option', { value: String(k), selected: k === d.kva }, kvaTexto(k))));
  const selClasse = h(
    'select',
    {
      id: 'trafo-classe',
      class: 'field',
      onChange: () => {
        d = trocarClasse(d, selClasse.value as Classe);
        desenharKvas();
        desenharCampos();
        mudou();
      },
    },
    ORDEM_CLASSES.map((c) => h('option', { value: c, selected: c === d.classe }, rotuloClasse(c))),
  );

  function desenharResultado(): void {
    if (!calculado || estaVazio(d)) {
      resultado.replaceChildren();
      return;
    }
    const m = medicao(d);
    const r = diagnosticar(m);
    const ruins = invalidos(d);
    resultado.replaceChildren(
      ...(ruins.length ? [h('p', { class: CALLOUT.danger, role: 'alert' }, `Valor que não é número em: ${ruins.map((c) => c.rotulo).join(', ')}. Ele ficou de fora do cálculo.`)] : []),
      secao('Seção 1 - Carregamento', Gauge, r.carregamento ? blocoCarregamento(m, r.carregamento) : falta('Informe a corrente de pelo menos uma fase.')),
      secao(
        'Seção 2 - Ajuste de TAP',
        Activity,
        r.tensao ? blocoTensao(r.tensao, 'fase-neutro', 'trafo') : falta('Informe as tensões fase-neutro.'),
        r.tensaoFF && h('div', { class: 'border-t border-fg/10 pt-4' }, blocoTensao(r.tensaoFF, 'fase-fase', 'trafo-ff')),
      ),
      secao('Diagnóstico consolidado', Zap, h('pre', { id: 'trafo-consolidado', class: `${PAINEL} p-4 text-sm text-fg whitespace-pre-wrap break-words font-sans` }, textoDiagnostico(m, r))),
    );
  }

  /** Marca o que impede o diagnóstico, rola até lá e avisa. */
  function validar(): boolean {
    const ruins = invalidos(d);
    const marcar = ruins.length ? ruins : temMedida(d) ? [] : camposDe(d.classe).slice(0, 1);
    const primeiro = marcar[0];
    if (!primeiro) return true;
    for (const c of marcar) marcarFaltando(byId(c.id));
    byId(primeiro.id).scrollIntoView({ behavior: 'smooth', block: 'center' });
    showToast(ruins.length ? `Digite só o número em: ${ruins.map((c) => c.rotulo).join(', ')}.` : 'Informe pelo menos uma corrente de fase ou tensão.', 'warning');
    return false;
  }

  function calcular(): boolean {
    if (!validar()) return false;
    calculado = true;
    desenharResultado();
    return true;
  }

  function copiar(): void {
    if (!calcular()) return;
    const m = medicao(d);
    void copiarTexto(textoDiagnostico(m, diagnosticar(m)), 'Diagnóstico copiado.');
  }

  const finalizar = h(
    'button',
    { type: 'button', id: 'btn-finalizar', class: `${btn('accent', 'lg')} shadow-lg shadow-accent/20`, onClick: () => { if (validar()) p.onFinalizar(); } },
    icon(CheckCircle2, 'w-5 h-5'),
    'Finalizar diagnóstico',
  );

  desenharKvas();
  desenharCampos();
  desenharResultado();

  return h(
    'section',
    { id: 'screen-trafo', class: 'space-y-6' },
    p.reaberta &&
      h(
        'div',
        { class: CALLOUT.warning, role: 'status', 'data-testid': 'corrigindo' },
        `Corrigindo o diagnóstico do transformador de ${identificacao(p.reaberta.dados)} (finalizado em ${dataHoraBR(new Date(p.reaberta.finalizadoEm))}). Toque em "Finalizar diagnóstico" para guardar a correção, ou em "Limpar" para descartá-la.`,
      ),
    secao(
      'Diagnóstico de Transformador',
      Zap,
      h('div', null, h('label', { for: 'trafo-classe', class: 'lbl' }, 'Nível de tensão'), selClasse),
      h('div', null, h('label', { for: 'trafo-kva', class: 'lbl' }, 'Transformador'), selKva),
      campos,
      h(
        'button',
        { type: 'button', id: 'btn-calcular-trafo', class: `${BTN_PRIMARY_LG} w-full`, onClick: () => { if (calcular()) resultado.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
        icon(Zap, 'w-5 h-5'),
        'Calcular diagnóstico',
      ),
    ),
    resultado,
    p.fotos.elemento,
    gradeBotoes(
      [
        finalizar,
        h('button', { type: 'button', id: 'btn-copiar-diagnostico', class: btn('primary', 'lg'), onClick: copiar }, icon(Copy, 'w-5 h-5'), 'Copiar'),
        h('button', { type: 'button', id: 'btn-limpar-trafo', class: btn('perigo', 'lg'), onClick: p.onLimpar }, icon(Eraser, 'w-5 h-5'), 'Limpar'),
      ],
      new Set([finalizar]),
    ),
  );
}
