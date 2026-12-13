import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { __MODULO__: JSON.stringify({ id: 'teste', nome: 'Teste', descricao: '', dono: '', versao: '1.0.0' }) },
  // O kit vem em TypeScript: passa pelo Vite, como o código do app.
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node', server: { deps: { inline: [/kit-campo/] } } },
});
