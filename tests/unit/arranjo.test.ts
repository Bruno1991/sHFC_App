import { describe, expect, it } from 'vitest';
import { gravarOrdem, gravarVista, lerOrdem, lerVista, mover, ordenar } from '../../casca/arranjo';

function memoria() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}
const apps = ['producao', 'acionamento', 'trafo', 'apresentacao'].map((id) => ({ id }));
const ids = (l: { id: string }[]) => l.map((m) => m.id);

describe('arranjo da tela inicial', () => {
  it('sem escolha: lista e a ordem padrão', () => {
    const s = memoria();
    expect(lerVista(s)).toBe('lista');
    expect(ids(ordenar(apps, lerOrdem(s)))).toEqual(['producao', 'acionamento', 'trafo', 'apresentacao']);
  });

  it('a ordem escolhida vale; app que não estava nela vai para o fim; id que sumiu não atrapalha', () => {
    expect(ids(ordenar(apps, ['apresentacao', 'saiu', 'trafo']))).toEqual(['apresentacao', 'trafo', 'producao', 'acionamento']);
  });

  it('mover sobe e desce, e não passa da ponta', () => {
    const o = ['a', 'b', 'c'];
    expect(mover(o, 'c', -1)).toEqual(['a', 'c', 'b']);
    expect(mover(o, 'a', 1)).toEqual(['b', 'a', 'c']);
    expect(mover(o, 'a', -1)).toEqual(o);
    expect(mover(o, 'c', 1)).toEqual(o);
  });

  it('grava e lê; gravado ilegível volta ao padrão', () => {
    const s = memoria();
    gravarVista(s, 'grade');
    gravarOrdem(s, ['trafo', 'producao']);
    expect(lerVista(s)).toBe('grade');
    expect(lerOrdem(s)).toEqual(['trafo', 'producao']);
    s.setItem('ferramentas:inicio:ordem', '{ruim');
    expect(lerOrdem(s)).toEqual([]);
  });
});
