import { Cable, CheckCircle2, ChevronDown, CircleCheck, CircleMinus, CircleX, ClipboardList, Copy, Eraser, type IconNode, ListChecks, Send, TriangleAlert, Wrench } from 'lucide';
import { dataHoraBR } from '../../comum/texto';
import { ocorrenciaLabel } from './domain/format';
import {
  ACESSOS,
  BITOLAS,
  CASOS,
  COMUNICACOES,
  OUTRO,
  PERGUNTAS,
  REDES_PRIMARIAS,
  REDES_SECUNDARIAS,
  type Resposta,
  RESPOSTAS,
  type Acionamento,
  type Escolha,
} from './domain/formulario';
import { montarMensagem } from './domain/mensagem';
import { camposFaltando } from './domain/validacao';
import type { TelaProps } from '../../comum/app-registros';
import { copiarTexto } from '../../comum/copiar';
import { btn, BTN_CHOICE, BTN_LINK, BTN_PRIMARY_LG, byId, CALLOUT, ESCOLHA_NAO, ESCOLHA_OFF, ESCOLHA_ON, gradeBotoes, h, icon, marcarFaltando, PAINEL, secao } from '../../comum/dom';
import { showToast } from '../../comum/feedback';
import { enviar } from './whatsapp';

type ChaveEscolha = 'acesso' | 'redePrimaria' | 'redeSecundaria' | 'bitola';
type ChaveTexto = 'ocorrencia' | 'equipe' | 'endereco' | 'identificado' | 'servico' | 'material' | 'fone';
type ChaveLista = 'casos' | 'comunicacao';

/** Uma opção de um grupo: o botão de escolha da Folha (SIM/NÃO, Solo/Dupla). */
interface Opcao {
  valor: string;
  rotulo: string;
  icone?: IconNode;
  /** Cores quando marcada (sem isto, ESCOLHA_ON). */
  marcada?: string;
}

/** SIM e NÃO com o ícone e a cor da Folha; N/A como o NÃO. */
const RESPOSTA: Record<Resposta, Pick<Opcao, 'icone' | 'marcada'>> = {
  Sim: { icone: CircleCheck },
  Não: { icone: CircleX, marcada: ESCOLHA_NAO },
  'N/A': { icone: CircleMinus, marcada: ESCOLHA_NAO },
};

const DICA = 'text-xs text-muted';

/**
 * A tela do acionamento: o formulário (montado a partir de domain/formulario.ts), as fotos, a prévia da mensagem e as
 * ações no fim. Cada alteração atualiza o estado, a prévia e o rascunho gravado, sem redesenhar (o foco e o teclado
 * ficam). Os ids dos campos são os do modelo original (o e2e compara as duas mensagens).
 */
export function acionamentoScreen(p: TelaProps<Acionamento>): HTMLElement {
  const a: Acionamento = structuredClone(p.inicial);
  /** Campos "Outro" e quando cada um aparece. */
  const outros: { el: HTMLElement; visivel: () => boolean }[] = [];
  const previa = h('pre', { id: 'preview', class: `${PAINEL} p-4 text-sm text-fg whitespace-pre-wrap break-words font-sans` });

  function atualizar(): void {
    for (const o of outros) o.el.hidden = !o.visivel();
    previa.textContent = montarMensagem(a);
  }

  function mudou(): void {
    atualizar();
    p.onChange(structuredClone(a));
  }

  // --- Peças do formulário ---------------------------------------------------------------------------------

  /** Campo "Outro": aparece só com a opção OUTRO escolhida; o texto fica guardado mesmo escondido. */
  function campoOutro(chave: ChaveEscolha, id: string, placeholder: string): HTMLInputElement {
    const el = h('input', { type: 'text', id, class: 'field', placeholder, 'aria-label': placeholder, value: a[chave].outro });
    el.addEventListener('input', () => {
      a[chave] = { ...a[chave], outro: el.value };
      mudou();
    });
    outros.push({ el, visivel: () => a[chave].opcao === OUTRO });
    return el;
  }

  /** Botões de um grupo de escolha: `aoTocar` muda o estado, `marcado` diz o que pintar. */
  function opcoes(nome: string, lista: readonly Opcao[], marcado: (valor: string) => boolean, aoTocar: (valor: string) => void): HTMLButtonElement[] {
    const pintar = () => {
      for (const [i, o] of lista.entries()) {
        const on = marcado(o.valor);
        const b = botoes[i]!;
        b.setAttribute('aria-pressed', String(on));
        for (const c of (o.marcada ?? ESCOLHA_ON).split(' ')) b.classList.toggle(c, on);
        for (const c of ESCOLHA_OFF.split(' ')) b.classList.toggle(c, !on);
      }
    };
    const botoes = lista.map((o) =>
      h(
        'button',
        {
          type: 'button',
          class: `${BTN_CHOICE} min-h-14 px-2 text-sm leading-tight`,
          'data-grupo': nome,
          'data-valor': o.valor,
          onClick: (ev) => {
            aoTocar(o.valor);
            pintar();
            ev.currentTarget?.dispatchEvent(new Event('change', { bubbles: true })); // tira o vermelho do grupo (marcarFaltando)
            mudou();
          },
        },
        o.icone && icon(o.icone, 'w-5 h-5 shrink-0'),
        o.rotulo,
      ),
    );
    pintar();
    return botoes;
  }

  const opcoesDe = (lista: readonly string[]): Opcao[] => lista.map((v) => ({ valor: v, rotulo: v }));

  /** Duas colunas iguais; a que sobra ocupa a linha de baixo inteira. */
  function grupo(id: string, rotulos: Record<string, string>, botoes: HTMLButtonElement[]): HTMLElement {
    const el = gradeBotoes(botoes);
    el.id = id;
    el.classList.add('opcoes');
    el.setAttribute('role', 'group');
    for (const [k, v] of Object.entries(rotulos)) el.setAttribute(k, v);
    return el;
  }

  /** Vários marcados; o id do grupo é o do modelo (`casos`, `comunicacao`). */
  const varias = (nome: string, chave: ChaveLista, lista: readonly string[], rotulos: Record<string, string>) =>
    grupo(
      chave,
      rotulos,
      opcoes(nome, opcoesDe(lista), (v) => a[chave].includes(v), (v) => {
        a[chave] = a[chave].includes(v) ? a[chave].filter((x) => x !== v) : [...a[chave], v];
      }),
    );

  /** Escolha única com "Outro" (acesso, redes). O `id` do grupo é o do modelo (o acesso é marcado se faltar). */
  function escolhaUnica(id: string, chave: Exclude<ChaveEscolha, 'bitola'>, titulo: string, lista: readonly string[], placeholder: string): HTMLElement {
    const botoes = opcoes(id, [...opcoesDe(lista), { valor: OUTRO, rotulo: 'Outro' }], (v) => a[chave].opcao === v, (v) => {
      a[chave] = { ...a[chave], opcao: v } satisfies Escolha;
    });
    return h('div', { class: 'flex flex-col gap-3' }, tituloGrupo(`${id}-titulo`, titulo), grupo(id, { 'aria-labelledby': `${id}-titulo` }, botoes), campoOutro(chave, `${id}_outro`, placeholder));
  }

  const tituloGrupo = (id: string, titulo: string) => h('p', { class: 'lbl', id }, titulo);

  /** Campo com o rótulo em cima (e, embaixo, o que vier junto). */
  const campo = (titulo: string, el: HTMLElement, ...resto: HTMLElement[]) => h('div', { class: 'flex flex-col gap-2' }, h('label', { class: 'lbl', for: el.id }, titulo), el, ...resto);

  function texto(chave: ChaveTexto, attrs: Record<string, string> = {}, longo = false): HTMLInputElement | HTMLTextAreaElement {
    const el = longo ? h('textarea', { id: chave, class: 'field', ...attrs }) : h('input', { type: 'text', id: chave, class: 'field', ...attrs });
    el.value = a[chave];
    el.addEventListener('input', () => {
      a[chave] = el.value;
      mudou();
    });
    return el;
  }

  function seletorBitola(): HTMLSelectElement {
    const el = h(
      'select',
      { id: 'bitola', class: 'field' },
      h('option', { value: '' }, 'Selecione…'),
      BITOLAS.map((b) => h('option', { value: b }, b)),
      h('option', { value: OUTRO }, 'Outra (digitar)'),
    );
    el.value = a.bitola.opcao;
    el.addEventListener('change', () => {
      a.bitola = { ...a.bitola, opcao: el.value };
      mudou();
    });
    return el;
  }

  function perguntas(): HTMLElement[] {
    return PERGUNTAS.map((pergunta, i) =>
      h(
        'div',
        { class: 'space-y-3 border-t border-fg/10 pt-4 first-of-type:border-t-0 first-of-type:pt-0', role: 'group', 'aria-labelledby': `q${i}-titulo` },
        h('p', { id: `q${i}-titulo`, class: 'text-sm font-bold text-fg' }, `${i + 1}. ${pergunta}`),
        h(
          'div',
          { class: 'grid grid-cols-3 gap-3' },
          opcoes(`q${i}`, RESPOSTAS.map((r) => ({ valor: r, rotulo: r.toUpperCase(), ...RESPOSTA[r] })), (v) => a.confirmacoes[i] === v, (v) => {
            a.confirmacoes = a.confirmacoes.map((r, j) => (j === i ? (v as Resposta) : r));
          }),
        ),
      ),
    );
  }

  // --- Ações ---------------------------------------------------------------------------------------------------

  /** Obrigatórios: marca o que falta, rola até o primeiro e avisa. */
  function validar(): boolean {
    const faltam = camposFaltando(a);
    for (const id of faltam) marcarFaltando(byId(id));
    const primeiro = faltam[0];
    if (!primeiro) return true;
    byId(primeiro).scrollIntoView({ behavior: 'smooth', block: 'center' });
    showToast('Preencha os campos obrigatórios (*)', 'warning');
    return false;
  }

  const enviarBtn = h(
    'button',
    {
      type: 'button',
      id: 'btnEnviar',
      class: BTN_PRIMARY_LG,
      onClick: () => {
        if (validar()) void enviar(a, p.fotos.blobs(), enviarBtn);
      },
    },
    iconeWhatsApp(),
    'Enviar WhatsApp',
  );
  const finalizar = h(
    'button',
    {
      type: 'button',
      id: 'btn-finalizar',
      class: `${btn('accent', 'lg')} shadow-lg shadow-accent/20`,
      onClick: () => {
        if (validar()) p.onFinalizar();
      },
    },
    icon(CheckCircle2, 'w-5 h-5'),
    'Finalizar acionamento',
  );

  // --- Formulário ----------------------------------------------------------------------------------------------

  const form = h(
    'form',
    { id: 'f', class: 'space-y-6', autocomplete: 'off', novalidate: true, onSubmit: (e) => e.preventDefault() },
    p.reaberta &&
      h(
        'div',
        { class: CALLOUT.warning, role: 'status', 'data-testid': 'corrigindo' },
        `Corrigindo o acionamento da ocorrência ${ocorrenciaLabel(p.reaberta.dados.ocorrencia)} (finalizado em ${dataHoraBR(new Date(p.reaberta.finalizadoEm))}). Toque em "Finalizar acionamento" para guardar a correção, ou em "Limpar" para descartá-la.`,
      ),
    secao('Tipo de caso', TriangleAlert, varias('caso', 'casos', CASOS, { 'aria-label': 'Tipo de caso' }), h('p', { class: DICA }, 'Pode marcar mais de um.')),
    secao('Em todos os casos confirmar', ListChecks, h('div', { id: 'perguntas', class: 'space-y-4' }, perguntas())),
    secao(
      'Dados do serviço',
      ClipboardList,
      campo('Número da Ocorrência *', texto('ocorrencia', { inputmode: 'numeric', 'aria-required': 'true' })),
      campo('Equipe *', texto('equipe', { 'aria-required': 'true' })),
      campo('Endereço do local do serviço / como chegar lá *', texto('endereco', { 'aria-required': 'true' }, true)),
      escolhaUnica('acesso', 'acesso', 'Condição de ACESSO ao local do serviço *', ACESSOS, 'Descreva a condição de acesso'),
      h(
        'div',
        { class: 'space-y-3' },
        tituloGrupo('comunicacao-titulo', 'Meio de COMUNICAÇÃO disponível no local'),
        varias('comunicacao', 'comunicacao', COMUNICACOES, { 'aria-labelledby': 'comunicacao-titulo' }),
      ),
    ),
    secao(
      'Rede',
      Cable,
      escolhaUnica('rede_primaria', 'redePrimaria', 'Tipo de REDE PRIMÁRIA (MT)', REDES_PRIMARIAS, 'Digite o tipo de rede primária'),
      campo('BITOLA da rede primária identificada no local', seletorBitola(), campoOutro('bitola', 'bitola_outro', 'Digite a bitola')),
      escolhaUnica('rede_secundaria', 'redeSecundaria', 'Tipo de REDE SECUNDÁRIA', REDES_SECUNDARIAS, 'Digite o tipo de rede secundária'),
    ),
    secao(
      'Serviço',
      Wrench,
      campo('O que foi identificado em campo', texto('identificado', {}, true)),
      campo('O que é pra ser feito (SERVIÇO)', texto('servico', {}, true)),
      campo('Material necessário', texto('material', {}, true)),
    ),
    p.fotos.elemento,
    secao(
      'Envio',
      Send,
      campo(
        'Número do WhatsApp de destino (opcional)',
        texto('fone', { type: 'tel', inputmode: 'numeric', placeholder: 'Ex.: 5592999999999', 'aria-describedby': 'fone-dica' }),
        h('p', { class: DICA, id: 'fone-dica' }, 'Com DDI 55 + DDD + número. Deixe vazio para escolher o contato ou grupo no WhatsApp. O número fica salvo neste aparelho.'),
      ),
      h('details', { class: 'group' }, h('summary', { class: `${BTN_LINK} cursor-pointer` }, icon(ChevronDown, 'w-4 h-4 group-open:rotate-180'), 'Ver prévia da mensagem'), previa),
    ),
    gradeBotoes(
      [
        finalizar,
        enviarBtn,
        h('button', { type: 'button', id: 'btnCopiar', class: btn('primary', 'lg'), onClick: () => void copiarTexto(montarMensagem(a), 'Texto copiado!') }, icon(Copy, 'w-5 h-5'), 'Copiar'),
        h('button', { type: 'button', id: 'btnLimpar', class: btn('perigo', 'lg'), onClick: p.onLimpar }, icon(Eraser, 'w-5 h-5'), 'Limpar'),
      ],
      new Set<HTMLElement>([finalizar, enviarBtn]),
    ),
  );

  atualizar();
  return form;
}

/** Ícone do WhatsApp do modelo original (desenho estático, nenhum dado do usuário). */
function iconeWhatsApp(): SVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [k, v] of Object.entries({ width: '20', height: '20', viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute(
    'd',
    'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2s.2-1.1.1-1.2l-.5-.3z',
  );
  svg.append(path);
  return svg;
}
