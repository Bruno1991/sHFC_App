import { h } from './dom';
import { closeModal, EVENTO_JANELA, isModalOpen, openModal } from './feedback';
import { androidBridge, noHub } from './platform';


/**
 * Botão/gesto "voltar" do Android. Com uma janela aberta, fecha a janela; com uma tela que `prende()` (preenchimento
 * aberto), chama `voltar()` (o Cancelar dela) em vez de sair. Uma entrada extra no histórico "segura" o voltar enquanto
 * isso; depois de recarregar, a entrada da sessão anterior ainda é a atual e é reaproveitada. No APK a MainActivity
 * chama `window.ferramentasBack()` antes. Devolve `sincronizar` (a chamar quando a tela muda) e `sair` (sai da tela do
 * app: no hub volta à tela inicial; no APK separado fecha o app).
 */
export function prenderVoltar(prende: () => boolean = () => false, voltar: () => void = () => undefined): { sincronizar: () => void; sair: () => void } {
  let entrada = (history.state as { prendeVoltar?: boolean } | null)?.prendeVoltar === true;
  // history.back() é assíncrono: até o popstate dele chegar não empilha outra entrada (abrir outra tela logo depois de
  // salvar faria esse popstate atrasado cancelar a tela nova).
  let pendente = 0;
  /** Saindo da tela pela janela de saída: nada mais segura o voltar. */
  let saindo = false;

  function sincronizar(): void {
    if (pendente > 0) return; // o popstate pendente chama de novo
    const segurar = !saindo && (isModalOpen() || prende());
    if (segurar && !entrada) {
      history.pushState({ prendeVoltar: true }, '');
      entrada = true;
    } else if (!segurar && entrada) {
      entrada = false;
      pendente++;
      history.back(); // desfaz a entrada extra ao sair pelos botões (o popstate é ignorado abaixo)
    }
  }

  window.ferramentasBack = () => {
    if (isModalOpen()) closeModal();
    else if (entrada) history.back(); // o popstate chama o voltar() da tela; sem isto, o APK separado fecharia o app
    else return false;
    return true;
  };
  const sair = () => {
    saindo = true;
    // APK separado: a página é a primeira do histórico, quem sai é o app (casca do kit 1.0.11 em diante).
    if (!noHub && androidBridge?.sair) {
      androidBridge.sair();
      return;
    }
    // Hub (ou navegador): a entrada extra e mais uma, de volta à tela inicial.
    const passos = entrada ? 2 : 1;
    entrada = false;
    history.go(-passos);
  };
  document.addEventListener(EVENTO_JANELA, sincronizar);
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') closeModal();
  });
  window.addEventListener('popstate', () => {
    if (pendente > 0) {
      pendente--;
    } else if (entrada) {
      entrada = false;
      if (isModalOpen()) closeModal();
      else voltar();
    } else return;
    sincronizar(); // ainda na tela (ou já em outra que segura): prende o próximo voltar
  });
  return { sincronizar, sair };
}

/** Texto da janela de saída: `descartar` e `salvar` trocam os rótulos dos botões (ex.: "Descartar correção"). */
export interface Saida {
  titulo: string;
  texto: string;
  descartar?: string;
  /** Rótulo do salvar: num registro que já existe, salvar é gravar as alterações nele ("Salvar alterações"). */
  salvar?: string;
}

/**
 * Janela de quem sai com um preenchimento em andamento (voltar do Android, Cancelar da tela), igual em todos os apps:
 * "Descartar", "Salvar para continuar depois" e "Continuar editando" (embaixo e com o foco: um toque ou Enter por
 * engano não perde nada). O rascunho já está gravado; `aoSalvar` só decide para onde ir.
 */
export function perguntarSaida(t: Saida, acoes: { aoDescartar: () => void; aoSalvar: () => void }): void {
  openModal(t.titulo, h('p', null, t.texto), [
    { label: t.descartar ?? 'Descartar', variant: 'danger', onClick: () => { closeModal(); acoes.aoDescartar(); } },
    { label: t.salvar ?? 'Salvar para continuar depois', variant: 'neutral', onClick: () => { closeModal(); acoes.aoSalvar(); } },
    { label: 'Continuar editando', variant: 'primary', onClick: closeModal },
  ]);
}

