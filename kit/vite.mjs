// A configuração do Vite de todo app: a página única (web/pagina.html), o Tailwind e a ficha do pacote.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { ficha, kit, lerApp, raiz } from './scripts/app.mjs';
import { semUso } from './scripts/arquivos.mjs';

export { UNUSED_ASSET_GLOBS } from './scripts/arquivos.mjs';

const texto = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/**
 * Política de conteúdo da página: só roda o que veio do próprio app (o script embutido, o do tema, entra pelo hash).
 * Nada de fora: nem script, nem conexão, nem imagem (os dados do turno não saem por uma `<img>`). Estilo embutido fica
 * liberado (o Tailwind do `pnpm dev` e os `style` dos elementos); as fotos são `blob:`/`data:`.
 */
export function politica(html) {
  const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
    (m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`,
  );
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    "frame-src 'none'",
  ].join('; ');
}

/** `pasta`: raiz do Vite, se não for a do projeto; `entrada`: o script da página; `saida`: pasta do build. */
export function configurar({ pasta = '', entrada = './src/main.ts', saida = 'dist', plugins = [] } = {}) {
  const app = lerApp();
  const dist = `${raiz}${saida}`;
  const pagina = {
    name: 'kit-pagina',
    transformIndexHtml: {
      order: 'pre',
      handler: () => {
        const html = readFileSync(`${kit}web/pagina.html`, 'utf8')
          .replaceAll('%NOME%', texto(app.nome))
          .replaceAll('%DESCRICAO%', texto(app.descricao))
          .replaceAll('%DONO%', texto(app.dono))
          .replaceAll('%TEMA_ANTIGO%', app.temaAntigo ?? '')
          .replaceAll('%ENTRADA%', entrada);
        return html.replace('%POLITICA%', politica(html));
      },
    },
  };
  const pacote = {
    name: 'kit-ficha',
    apply: 'build',
    closeBundle() {
      for (const f of readdirSync(dist, { recursive: true })) if (semUso(f)) rmSync(`${dist}/${f}`);
      writeFileSync(`${dist}/modulo.json`, JSON.stringify(ficha(app))); // o Android lê daqui a versão e o nome
    },
  };
  return defineConfig({
    root: `${raiz}${pasta}`,
    base: './', // funciona em qualquer pasta: no APK, no hub e no GitHub Pages
    build: { outDir: dist, emptyOutDir: true },
    define: { __MODULO__: JSON.stringify(ficha(app)) },
    preview: { host: '0.0.0.0', port: app.porta, strictPort: true },
    optimizeDeps: { exclude: ['kit-campo'] },
    plugins: [pagina, tailwindcss(), pacote, ...plugins],
  });
}
