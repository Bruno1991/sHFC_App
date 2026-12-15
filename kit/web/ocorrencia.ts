import { h } from './dom';
import { enderecoDa, ocorrencias, type OSDoTurno, rotuloOcorrencia, type TurnoCompartilhado } from './turno';

type Campo = HTMLInputElement | HTMLTextAreaElement;

/** Rótulo com o campo embaixo; `antes` fica entre os dois (a lista da Folha acima do número). */
export function campoRotulado(titulo: string, campo: HTMLElement, ...antes: HTMLElement[]): HTMLElement {
  return h('div', { class: 'flex flex-col gap-2' }, h('label', { class: 'lbl', for: campo.id }, titulo), ...antes, campo);
}

/** Escreve no campo como se o eletricista tivesse digitado: a tela grava pelo próprio ouvinte de `input`. */
function escrever(campo: Campo, valor: string): void {
  if (campo.value === valor) return;
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
  if (valor) campo.dispatchEvent(new Event('change'));
}

/**
 * O número da ocorrência com o rótulo e, no hub com ocorrências na Folha de Produção, a lista delas acima do campo (que
 * continua digitável). Escolher uma, ou digitar o número de uma da lista, escreve o número e a UTM no endereço
 * (`enderecoDa`); OS sem número traz só a UTM (o número digitado à mão fica; vazio, ganha o foco). Trocar o número por um que
 * não está na lista tira a UTM da ocorrência que estava escolhida.
 */
export function campoOcorrencia(titulo: string, campos: { numero: Campo; endereco: Campo }, turno: TurnoCompartilhado | null): HTMLElement {
  const oss = ocorrencias(turno);
  if (!turno || !oss.length) return campoRotulado(titulo, campos.numero);
  const lista = h(
    'select',
    { id: 'ocorrencia-folha', class: 'field', 'aria-label': 'Ocorrência da Folha de Produção' },
    h('option', { value: '' }, 'Escolher da Folha de Produção…'),
    oss.map((o, i) => h('option', { value: String(i) }, rotuloOcorrencia(o))),
  );
  const escolhida = (): OSDoTurno | undefined => (lista.value ? oss[Number(lista.value)] : undefined);
  /** Posição na lista da ocorrência com este número (-1: nenhuma). */
  const posicao = (numero: string) => (numero.trim() ? oss.findIndex((o) => o.numero === numero.trim()) : -1);
  const mostrar = (i: number) => (lista.value = i < 0 ? '' : String(i));

  function aplicar(os: OSDoTurno): void {
    // S/N: sai o número de outra ocorrência da lista; o digitado à mão fica.
    if (os.numero || posicao(campos.numero.value) >= 0) escrever(campos.numero, os.numero);
    escrever(campos.endereco, enderecoDa(os, campos.endereco.value, turno!));
    if (!campos.numero.value.trim()) campos.numero.focus();
  }

  lista.addEventListener('change', () => {
    const os = escolhida();
    if (os) aplicar(os);
  });
  campos.numero.addEventListener('input', () => {
    const i = posicao(campos.numero.value);
    if (i < 0 && escolhida()?.numero === '') return; // S/N escolhida: o número é digitado depois
    const antes = escolhida();
    mostrar(i);
    if (i >= 0 && oss[i] !== antes) aplicar(oss[i]!);
    else if (i < 0 && antes) escrever(campos.endereco, enderecoDa({ ...antes, utm: '' }, campos.endereco.value, turno!));
  });
  mostrar(posicao(campos.numero.value));
  return campoRotulado(titulo, campos.numero, lista);
}
