import { readFileSync } from 'node:fs';
import { ESTILOS } from 'kit-campo/e2e';
import { expect, it } from 'vitest';

it('os testes de tela passam por todos os temas do app: tema novo entra em ESTILOS de kit/e2e.mjs', () => {
  const tema = readFileSync('kit/web/theme.ts', 'utf8');
  expect([...tema.matchAll(/\{ id: '([^']+)', grupo:/g)].map((m) => m[1])).toEqual(ESTILOS);
});
