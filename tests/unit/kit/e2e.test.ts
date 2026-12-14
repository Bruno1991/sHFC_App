import { readFileSync } from 'node:fs';
import { ESTILOS, SO_CLARO } from 'kit-campo/e2e';
import { expect, it } from 'vitest';

const tema = readFileSync('kit/web/theme.ts', 'utf8');

it('os testes de tela passam por todos os temas do app: tema novo entra em ESTILOS de kit/e2e.mjs', () => {
  expect([...tema.matchAll(/\{ id: '([^']+)', grupo:/g)].map((m) => m[1])).toEqual(ESTILOS);
});

it('tema sem variante escura (`soClaro`): os testes e o script de antes da pintura sabem dele', () => {
  expect([...tema.matchAll(/\{ id: '([^']+)', grupo:.*soClaro: true/g)].map((m) => m[1])).toEqual(SO_CLARO);
  const pagina = readFileSync('kit/web/pagina.html', 'utf8');
  expect([...pagina.matchAll(/e === '([^']+)'/g)].map((m) => m[1])).toEqual(SO_CLARO);
});
