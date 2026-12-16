import { h, substituirQuandoEscondido } from './dom';

/** Valor da opção "Outro (digitar)" na lista: não colide com nenhum texto de opção nem com uma posição. */
const OUTRO = '\u0000outro';

export interface ListaComOutro {
  lista: HTMLSelectElement;
  /** "Outro (digitar)" escolhido. */
  outro(): boolean;
  /** Troca as opções e escolhe `valor`: vazio, uma das opções, ou "Outro" quando não estiver na lista. */
  opcoes(novas: readonly string[] | readonly { valor: string; rotulo: string }[], valor: string): void;
  /** Mostra o campo de digitar, ou esconde (depois de mudar a lista por código). */
  mostrarCampo(): void;
}

/**
 * Lista com o "Escolher…" no topo e "Outro (digitar)" no fim; o campo de digitar fica embaixo e só aparece com "Outro"
 * (ou quando `mostrar` disser). Escondido e faltando, quem fica vermelha é a lista. A tela grava pelos próprios ouvintes
 * de `change` da lista e de `input` do campo; o deste vem antes, então o campo já está certo quando eles rodam.
 */
export function listaComOutro(o: {
  id: string;
  vazio: string;
  campo: HTMLInputElement | HTMLTextAreaElement;
  rotuloOutro?: string;
  mostrar?: () => boolean;
}): ListaComOutro {
  const lista = h('select', { id: o.id, class: 'field' });
  const outro = () => lista.value === OUTRO;
  const mostrarCampo = () => o.campo.classList.toggle('hidden', !(o.mostrar?.() ?? outro()));
  lista.addEventListener('change', mostrarCampo);
  substituirQuandoEscondido(o.campo, lista);
  return {
    lista,
    outro,
    mostrarCampo,
    opcoes(novas, valor) {
      const itens = novas.map((n) => (typeof n === 'string' ? { valor: n, rotulo: n } : n));
      lista.replaceChildren(
        h('option', { value: '' }, o.vazio),
        ...itens.map((i) => h('option', { value: i.valor }, i.rotulo)),
        h('option', { value: OUTRO }, o.rotuloOutro ?? 'Outro (digitar)'),
      );
      lista.value = !valor ? '' : itens.some((i) => i.valor === valor) ? valor : OUTRO;
      mostrarCampo();
    },
  };
}
