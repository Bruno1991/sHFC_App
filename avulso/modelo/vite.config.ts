import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';
import modulo from './modulos/__ID__/modulo.json' with { type: 'json' };
import pkg from './package.json' with { type: 'json' };

const raiz = import.meta.dirname;
// A versão é a do app (package.json, a mesma do APK), não a do módulo no hub.
const app = { id: modulo.id, nome: modulo.nome, descricao: modulo.descricao, dono: modulo.dono, versao: pkg.version };
const texto = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

const pagina: Plugin = {
  name: 'pagina-comum',
  transformIndexHtml: {
    order: 'pre',
    handler: () =>
      readFileSync(`${raiz}/comum/pagina.html`, 'utf8')
        .replaceAll('%NOME%', texto(app.nome))
        .replaceAll('%DESCRICAO%', texto(app.descricao))
        .replaceAll('%DONO%', texto(app.dono)),
  },
};

export default defineConfig({
  root: `${raiz}/app`,
  publicDir: `${raiz}/modulos/__ID__/public`,
  // Caminhos relativos: o build funciona em qualquer pasta. A pasta é a do hub para os testes de tela serem os mesmos.
  base: './',
  build: { outDir: `${raiz}/dist/m/__ID__`, emptyOutDir: true },
  define: { __MODULO__: JSON.stringify(app), __MODULOS__: '[]' },
  plugins: [pagina, tailwindcss()],
});
