import '@fontsource-variable/inter';
import '../comum/fonts.css';
import '../comum/styles.css';
import { btn, byId, h } from '../comum/dom';
import { desistir, migrar } from './migrar';

const abrir = () => import('../modulos/__ID__/main');

// Antes de o módulo ler o que está gravado. O estilo vem acima para a página não aparecer crua enquanto isso.
migrar().then(abrir, (erro) => {
  console.error('Dados da versão 1.0:', erro);
  const semEles = () => {
    desistir();
    void abrir();
  };
  byId('app').replaceChildren(
    h(
      'div',
      { class: 'card p-5 space-y-4', role: 'alert' },
      h('p', { class: 'font-semibold text-fg' }, 'Não foi possível trazer os acionamentos da versão anterior. Eles continuam guardados no celular.'),
      h('p', { class: 'text-sm text-muted' }, 'Libere espaço no celular, se estiver cheio, e tente de novo.'),
      h('button', { type: 'button', class: `${btn('primary')} w-full`, onClick: () => location.reload() }, 'Tentar de novo'),
      h('button', { type: 'button', class: `${btn('neutral')} w-full`, onClick: semEles }, 'Começar sem eles'),
    ),
  );
});
