import { describe, expect, it } from 'vitest';
import { caber, emParalelo } from 'kit-campo/imagem';

describe('caber', () => {
  it('reduz pelo lado maior, mantém a proporção e nunca aumenta', () => {
    expect(caber(4000, 3000, 1600)).toEqual({ largura: 1600, altura: 1200 });
    expect(caber(3000, 4000, 270)).toEqual({ largura: 203, altura: 270 });
    expect(caber(800, 600, 1600)).toEqual({ largura: 800, altura: 600 });
  });
});

describe('emParalelo', () => {
  it('roda no máximo `limite` ao mesmo tempo e devolve na ordem dos itens', async () => {
    let rodando = 0;
    let maximo = 0;
    const atrasos = [30, 5, 20, 1, 10];
    const resultados = await Promise.all(
      emParalelo(atrasos, 2, async (ms, i) => {
        rodando++;
        maximo = Math.max(maximo, rodando);
        await new Promise((r) => setTimeout(r, ms));
        rodando--;
        return i;
      }),
    );
    expect(maximo).toBe(2);
    expect(resultados).toEqual([0, 1, 2, 3, 4]);
  });

  it('a falha de um item não derruba os outros', async () => {
    const [a, b] = emParalelo([1, 2], 1, async (n) => {
      if (n === 1) throw new Error('falhou');
      return n;
    });
    await expect(a).rejects.toThrow('falhou');
    await expect(b).resolves.toBe(2);
  });
});
