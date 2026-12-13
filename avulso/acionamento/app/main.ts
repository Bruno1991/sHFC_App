import '@fontsource-variable/inter';
import '../comum/fonts.css';
import '../comum/styles.css';
import { migrar } from './migrar';

// Antes de o módulo ler o que está gravado. O estilo vem acima para a página não aparecer crua enquanto isso.
void migrar()
  .catch((erro) => console.error('Dados da versão 1.0:', erro))
  .then(() => import('../modulos/__ID__/main'));
