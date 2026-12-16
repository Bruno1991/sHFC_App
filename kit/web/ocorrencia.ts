import { h } from './dom';
import { listaComOutro } from './lista-outro';
import { enderecoDa, ocorrencias, type OSDoTurno, rotuloOcorrencia, semUtm, type TurnoCompartilhado } from './turno';

type Campo = HTMLInputElement | HTMLTextAreaElement;

/** Rótulo com o campo embaixo; `depois` fica abaixo do campo (o número digitado, abaixo da lista da Folha). */
export function campoRotulado(titulo: string, campo: HTMLElement, ...depois: HTMLElement[]): HTMLElement {
  return h('div', { class: 'flex flex-col gap-2' }, h('label', { class: 'lbl', for: campo.id }, titulo), campo, ...depois);
}

/** Escreve no campo como se o eletricista tivesse digitado: a tela grava pelo próprio ouvinte de `input`. */
function escrever(campo: Campo, valor: string): void {
  if (campo.value === valor) return;
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
  if (valor) campo.dispatchEvent(new Event('change'));
}

/**
 * O número da ocorrência com o rótulo. No hub com ocorrências na Folha de Produção, uma lista só: as ocorrências da Folha
 * e "Outro (digitar)" no fim. O campo do número só aparece com "Outro" ou com uma OS sem número (S/N), que precisa dele.
 * Escolher uma ocorrência escreve o número e a UTM no endereço (`enderecoDa`); a S/N traz só a UTM (o número digitado à
 * mão fica; vazio, ganha o foco). Sair de uma ocorrência tira a UTM dela e o número que veio dela. Digitar o número de uma
 * da lista (ao sair do campo) escolhe essa ocorrência. Campo do número escondido e faltando: a lista fica vermelha no lugar
 * dele (`listaComOutro`).
 */
export function campoOcorrencia(titulo: string, campos: { numero: Campo; endereco: Campo }, turno: TurnoCompartilhado | null): HTMLElement {
  const oss = ocorrencias(turno);
  if (!turno || !oss.length) return campoRotulado(titulo, campos.numero);
  const { numero, endereco } = campos;
  /** Posição na lista da ocorrência com este número (-1: nenhuma). */
  const posicao = (n: string) => (n.trim() ? oss.findIndex((o) => o.numero === n.trim()) : -1);
  const escolhida = (): OSDoTurno | undefined => (lista.value && !escolha.outro() ? oss[Number(lista.value)] : undefined);
  // O campo do número aparece com "Outro" e com uma S/N, que precisa dele.
  const escolha = listaComOutro({ id: 'ocorrencia-folha', vazio: 'Escolher da Folha de Produção…', campo: numero, mostrar: () => escolha.outro() || escolhida()?.numero === '' });
  const { lista, mostrarCampo } = escolha;
  if (numero.hasAttribute('aria-required')) lista.setAttribute('aria-required', numero.getAttribute('aria-required')!);
  numero.setAttribute('aria-label', titulo.replace(/\s*\*$/, ''));
  let anterior = escolhida();

  /** Tira a UTM e o número que vieram da ocorrência que estava escolhida. */
  function largar(os: OSDoTurno | undefined): void {
    if (!os) return;
    if (os.utm) escrever(endereco, semUtm(endereco.value, [os.utm]));
    if (posicao(numero.value) >= 0) escrever(numero, '');
  }
  function aplicar(os: OSDoTurno): void {
    // S/N: sai o número de outra ocorrência da lista; o digitado à mão fica.
    if (os.numero || posicao(numero.value) >= 0) escrever(numero, os.numero);
    escrever(endereco, enderecoDa(os, endereco.value, turno!));
  }
  function escolher(): void {
    const os = escolhida();
    if (os) aplicar(os);
    else {
      largar(anterior);
      if (lista.value === '') escrever(numero, ''); // nada escolhido: não fica número escondido
    }
    anterior = os;
    mostrarCampo();
    if (!numero.classList.contains('hidden') && !numero.value.trim()) numero.focus();
  }

  lista.addEventListener('change', escolher);
  numero.addEventListener('change', () => {
    const i = posicao(numero.value);
    if (i < 0 || escolhida() === oss[i]) return;
    lista.value = String(i);
    escolher();
  });
  // Ao abrir: o número de uma da lista escolhe ela; outro número com a UTM de uma S/N no endereço, a S/N; senão "Outro".
  const i = posicao(numero.value);
  const sn = oss.findIndex((o) => !o.numero && !!o.utm && endereco.value.includes(o.utm));
  // Valor fora da lista (o número digitado) escolhe "Outro".
  const opcoes = oss.map((o, k) => ({ valor: String(k), rotulo: rotuloOcorrencia(o) }));
  escolha.opcoes(opcoes, i >= 0 ? String(i) : !numero.value.trim() ? '' : sn >= 0 ? String(sn) : numero.value);
  anterior = escolhida();
  return campoRotulado(titulo, lista, numero);
}
