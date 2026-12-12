import { describe, expect, it } from 'vitest';
import { camposDe, estaVazio, invalidos, medicao, medicoesVazias, temMedida, trocarClasse } from '../../../modulos/trafo/medicoes';
import { registros, STORAGE_KEY } from '../../../modulos/trafo/storage';

const tri = () => ({ ...medicoesVazias('127/220'), kva: 75, correntes: { A: '90', B: '80', C: '70' }, tensoesFF: { AB: '220', BC: '221', CA: '' } });

describe('formulário do diagnóstico', () => {
  it('em branco nada entra como medida (a tensão nominal é só exemplo)', () => {
    const d = medicoesVazias('127/220');
    expect(estaVazio(d)).toBe(true);
    expect(temMedida(d)).toBe(false);
    expect(medicao(d).tensoes).toEqual({ A: null, B: null, C: null });
    expect(camposDe('127/220').find((c) => c.id === 'trafo-van')?.exemplo).toBe('127');
  });

  it('trocar para o monofásico apaga o que ele não tem e volta a um trafo que existe nele', () => {
    const d = trocarClasse(tri(), '115/230');
    expect(d).toEqual({ ...medicoesVazias('115/230'), kva: 5, correntes: { A: '90', B: '80', C: '' }, tensoesFF: { AB: '220', BC: '', CA: '' } });
    expect(trocarClasse(tri(), '220/380').kva).toBe(75);
  });

  it('texto que não é número: aponta o campo; só o neutro ou só zeros não é medida', () => {
    expect(invalidos({ ...tri(), neutro: '12A' }).map((c) => c.rotulo)).toEqual(['Neutro (A)']);
    expect(temMedida({ ...medicoesVazias(), neutro: '5' })).toBe(false);
    expect(temMedida({ ...medicoesVazias(), correntes: { A: '0', B: '', C: '' } })).toBe(false);
  });

  it('gravado e lido sem perder nada; classe que não existe mais não vira outra calada', () => {
    const mapa = new Map<string, string>();
    const store = { getItem: (k: string) => mapa.get(k) ?? null, setItem: (k: string, v: string) => void mapa.set(k, v) };
    const d = { ...registros.emptyData(), rascunho: tri() };
    registros.finalizarDados(d, 'r1', '2026-12-12T10:00:00.000Z', 0);
    d.rascunho = tri();
    registros.saveData(store, d);
    expect(registros.loadData(store)).toEqual(d);
    mapa.set(STORAGE_KEY, mapa.get(STORAGE_KEY)!.replaceAll('127/220', '120/240'));
    const lido = registros.loadData(store);
    expect(lido.historico).toEqual([]);
    expect(lido.rascunho).toEqual(medicoesVazias());
  });
});
