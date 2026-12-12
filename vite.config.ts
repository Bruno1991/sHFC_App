import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';
import { alvo, modulos, raiz } from './scripts/alvos.mjs';

// Um alvo por vez (ALVO=casca|producao|acionamento|trafo): cada módulo é um pacote inteiro, sem arquivo dividido com os
// outros, para poder ser trocado sozinho no aparelho.
const a = alvo(process.env.ALVO ?? 'casca');
const texto = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const publico = ({ id, nome, descricao, dono, versao }: typeof a) => ({ id, nome, descricao, dono, versao });

/** A página é a mesma para todos (comum/pagina.html): topo, rodapé e janelas não têm como divergir. */
const pagina: Plugin = {
  name: 'pagina-comum',
  transformIndexHtml: {
    order: 'pre',
    handler: () =>
      readFileSync(`${raiz}comum/pagina.html`, 'utf8')
        .replaceAll('%NOME%', texto(a.nome))
        .replaceAll('%DESCRICAO%', texto(a.descricao))
        .replaceAll('%DONO%', texto(a.dono)),
  },
};

export default defineConfig({
  root: `${raiz}${a.pasta}`,
  // Caminhos relativos: o build funciona em qualquer pasta.
  base: './',
  define: { __MODULO__: JSON.stringify(publico(a)), __MODULOS__: JSON.stringify(modulos.map(publico)) },
  plugins: [pagina, tailwindcss()],
});
