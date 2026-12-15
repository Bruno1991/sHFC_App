import { CheckCircle2, Copy, Eraser, Share2 } from 'lucide';
import { btn, gradeBotoes, h, icon } from './dom';

interface Acoes {
  /** "Finalizar acionamento". */
  finalizar: string;
  /** Confere o que falta (marca na tela e avisa); sem isso em ordem, não finaliza nem copia. */
  validar: () => boolean;
  onFinalizar: () => void;
  onCopiar: () => void;
  onLimpar: () => void;
}

/**
 * As ações no fim de todo formulário de app-registros.ts: Finalizar na linha toda, Copiar e Limpar embaixo. Finalizar
 * guarda no histórico e abre a janela com Baixar, Abrir, Compartilhar, Editar e Excluir (historico.ts).
 */
export function acoesFormulario(a: Acoes): HTMLElement {
  const finalizar = h(
    'button',
    { type: 'button', id: 'btn-finalizar', class: `${btn('accent', 'lg')} shadow-lg shadow-accent/20`, onClick: () => { if (a.validar()) a.onFinalizar(); } },
    icon(CheckCircle2, 'w-5 h-5'),
    a.finalizar,
  );
  return gradeBotoes(
    [
      finalizar,
      h('button', { type: 'button', id: 'btn-copiar', class: btn('primary', 'lg'), onClick: () => { if (a.validar()) a.onCopiar(); } }, icon(Copy, 'w-5 h-5'), 'Copiar'),
      h('button', { type: 'button', id: 'btn-limpar', class: btn('perigo', 'lg'), onClick: a.onLimpar }, icon(Eraser, 'w-5 h-5'), 'Limpar'),
    ],
    new Set([finalizar]),
  );
}

interface AcoesTexto {
  /** Confere o que falta (marca na tela e avisa); sem isso em ordem, não copia nem compartilha. */
  validar: () => boolean;
  onCopiar: () => void;
  onCompartilhar: () => void;
}

/**
 * As ações no fim de um formulário que só vira texto, sem histórico nem PDF (Apresentação de Equipe): Copiar e
 * Compartilhar lado a lado.
 */
export function acoesTexto(a: AcoesTexto): HTMLElement {
  const quando = (f: () => void) => () => { if (a.validar()) f(); };
  return gradeBotoes([
    h('button', { type: 'button', id: 'btn-copiar', class: btn('primary', 'lg'), onClick: quando(a.onCopiar) }, icon(Copy, 'w-5 h-5'), 'Copiar'),
    h('button', { type: 'button', id: 'btn-compartilhar', class: `${btn('accent', 'lg')} shadow-lg shadow-accent/20`, onClick: quando(a.onCompartilhar) }, icon(Share2, 'w-5 h-5'), 'Compartilhar'),
  ]);
}
