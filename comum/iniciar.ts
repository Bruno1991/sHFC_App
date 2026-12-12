import '@fontsource-variable/inter';
import './fonts.css';
import './styles.css';
import { BTN_LINK, byId, h } from './dom';
import { androidBridge } from './platform';
import { initTheme } from './theme';
import { initUpdates } from './update';

/**
 * Abertura de todo módulo: tema, rodapé com a versão e a tela (`abrir` lê o espelho do IndexedDB antes de desenhar).
 * Só depois de a tela abrir o Android é avisado de que esta versão funciona; sem o aviso, ele volta para a anterior.
 */
export function iniciar(abrir: () => void | Promise<void>): void {
  initTheme(byId('theme-toggle'), byId('estilo-toggle'));
  initUpdates();
  if (__MODULO__.id !== 'casca') byId('app-version').after(h('p', null, h('a', { href: '../../inicio/index.html', id: 'link-inicio', class: `${BTN_LINK} sobre-app underline` }, 'Ferramentas de Campo')));
  void Promise.resolve()
    .then(abrir)
    .then(() => androidBridge?.pronto(__MODULO__.id, __MODULO__.versao))
    .catch((erro) => {
      console.error('Erro ao abrir:', erro);
      byId('app').textContent = 'Não foi possível abrir esta ferramenta. Feche e abra de novo; os seus dados continuam salvos.';
    });
  // Pede ao navegador para não apagar os dados quando faltar espaço no celular.
  void navigator.storage?.persist?.().catch(() => undefined);
}
