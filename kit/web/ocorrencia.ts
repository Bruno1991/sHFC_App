import { h, marcarFaltando } from './dom';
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

/** Valor da opção "Outro (digitar)": não colide com a posição de uma ocorrência. */
const OUTRO = 'outro';

/**
 * O número da ocorrência com o rótulo. No hub com ocorrências na Folha de Produção, uma lista só: as ocorrências da Folha
 * e "Outro (digitar)" no fim. O campo do número só aparece com "Outro" ou com uma OS sem número (S/N), que precisa dele.
 * Escolher uma ocorrência escreve o número e a UTM no endereço (`enderecoDa`); a S/N traz só a UTM (o número digitado à
 * mão fica; vazio, ganha o foco). Sair de uma ocorrência tira a UTM dela e o número que veio dela. Digitar o número de uma
 * da lista (ao sair do campo) escolhe essa ocorrência. Campo do número escondido e marcado como faltando: a lista fica
 * vermelha no lugar dele.
 */
export function campoOcorrencia(titulo: string, campos: { numero: Campo; endereco: Campo }, turno: TurnoCompartilhado | null): HTMLElement {
  const oss = ocorrencias(turno);
  if (!turno || !oss.length) return campoRotulado(titulo, campos.numero);
  const { numero, endereco } = campos;
  const lista = h(
    'select',
    { id: 'ocorrencia-folha', class: 'field' },
    h('option', { value: '' }, 'Escolher da Folha de Produção…'),
    oss.map((o, i) => h('option', { value: String(i) }, rotuloOcorrencia(o))),
    h('option', { value: OUTRO }, 'Outro (digitar)'),
  );
  if (numero.hasAttribute('aria-required')) lista.setAttribute('aria-required', numero.getAttribute('aria-required')!);
  numero.setAttribute('aria-label', titulo.replace(/\s*\*$/, ''));

  /** Posição na lista da ocorrência com este número (-1: nenhuma). */
  const posicao = (n: string) => (n.trim() ? oss.findIndex((o) => o.numero === n.trim()) : -1);
  const escolhida = (): OSDoTurno | undefined => (lista.value && lista.value !== OUTRO ? oss[Number(lista.value)] : undefined);
  const mostrarCampo = () => numero.classList.toggle('hidden', !(lista.value === OUTRO || escolhida()?.numero === ''));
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
  // Validação do app marca o número; escondido, quem fica vermelha é a lista.
  new MutationObserver(() => {
    if (numero.classList.contains('faltando') && numero.classList.contains('hidden')) marcarFaltando(lista);
  }).observe(numero, { attributes: true, attributeFilter: ['class'] });

  // Ao abrir: o número de uma da lista escolhe ela; outro número com a UTM de uma S/N no endereço, a S/N; senão "Outro".
  const i = posicao(numero.value);
  const sn = oss.findIndex((o) => !o.numero && !!o.utm && endereco.value.includes(o.utm));
  lista.value = i >= 0 ? String(i) : !numero.value.trim() ? '' : sn >= 0 ? String(sn) : OUTRO;
  anterior = escolhida();
  mostrarCampo();
  return campoRotulado(titulo, lista, numero);
}
