import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { __MODULO__: JSON.stringify({ id: 'teste', nome: 'Teste', descricao: '', dono: '', versao: '1.0.0' }) },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
});
