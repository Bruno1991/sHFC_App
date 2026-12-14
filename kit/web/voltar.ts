import { closeModal, EVENTO_JANELA, isModalOpen } from './feedback';

/**
 * Botão/gesto "voltar" do Android. Com uma janela aberta, fecha a janela; com uma tela que `prende()` (preenchimento
 * aberto), chama `voltar()` (o Cancelar dela) em vez de sair. Uma entrada extra no histórico "segura" o voltar enquanto
 * isso; depois de recarregar, a entrada da sessão anterior ainda é a atual e é reaproveitada. No APK a MainActivity
 * chama `window.ferramentasBack()` antes. Devolve a função a chamar quando a tela muda.
 */
export function prenderVoltar(prende: () => boolean = () => false, voltar: () => void = () => undefined): () => void {
  let entrada = (history.state as { prendeVoltar?: boolean } | null)?.prendeVoltar === true;
  // history.back() é assíncrono: até o popstate dele chegar não empilha outra entrada (abrir outra tela logo depois de
  // salvar faria esse popstate atrasado cancelar a tela nova).
  let pendente = 0;

  function sincronizar(): void {
    if (pendente > 0) return; // o popstate pendente chama de novo
    const segurar = isModalOpen() || prende();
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
  return sincronizar;
}
