import { describe, expect, it } from 'vitest';
import { CLASSES, classificar, correnteNominal, diagnosticar, lerNumero, type Medicao, redistribuicaoTexto, textoDiagnostico } from '../../../modulos/trafo/calculo';

const medicao = (over: Partial<Medicao> = {}): Medicao => ({
  classe: '127/220',
  kva: 75,
  correntes: { A: 0, B: 0, C: 0 },
  neutro: 0,
  tensoes: { A: 127, B: 127, C: 127 },
  tensoesFF: { AB: null, BC: null, CA: null },
  ...over,
});

describe('corrente nominal pela fórmula', () => {
  it('trifásico 127/220 e 220/380: kVA·1000/(√3·V de linha), iguais às do arquivo base', () => {
    expect(CLASSES['127/220'].kvas.map((k) => correnteNominal('127/220', k))).toEqual([78.7, 118.1, 196.8, 295.2, 393.6]);
    expect(CLASSES['220/380'].kvas.map((k) => correnteNominal('220/380', k))).toEqual([45.6, 68.4, 114, 170.9, 227.9]);
  });

  it('monofásico 115/230: kVA·1000/230 (a fase-fase)', () => {
    expect(CLASSES['115/230'].kvas).toEqual([5, 10, 15, 25, 30]);
    expect(CLASSES['115/230'].kvas.map((k) => correnteNominal('115/230', k))).toEqual([21.7, 43.5, 65.2, 108.7, 130.4]);
  });
});

describe('carregamento', () => {
  it('maior fase ÷ nominal; mais e menos carregadas; trafo adequado', () => {
    const d = diagnosticar(medicao({ correntes: { A: 150, B: 100, C: 90 }, neutro: 20 }));
    expect(d.carregamento!.percentual).toBeCloseTo((150 / 196.8) * 100, 6);
    expect(d.carregamento!.maisCarregadas).toEqual(['A']);
    expect(d.carregamento!.menosCarregadas).toEqual(['C']);
    expect(d.carregamento!.sobrecarga).toBe(false);
    expect(d.carregamento!.repotencializar).toBeNull();
  });

  it('empate: as fases empatadas entram juntas; todas iguais = equilibradas', () => {
    const empate = diagnosticar(medicao({ correntes: { A: 100, B: 100, C: 50 } })).carregamento!;
    expect(empate.maisCarregadas).toEqual(['A', 'B']);
    expect(empate.equilibradas).toBe(false);
    const iguais = diagnosticar(medicao({ correntes: { A: 80, B: 80, C: 80 } })).carregamento!;
    expect(iguais.equilibradas).toBe(true);
  });

  it('acima de 100%: recomenda o menor trafo da classe cuja nominal passa da maior fase', () => {
    const c = diagnosticar(medicao({ kva: 75, correntes: { A: 250, B: 120, C: 100 } })).carregamento!;
    expect(c.sobrecarga).toBe(true);
    expect(c.repotencializar).toEqual({ kva: 112.5, nominal: 295.2 });
  });

  it('acima do maior trafo cadastrado: sem recomendação', () => {
    const c = diagnosticar(medicao({ kva: 150, correntes: { A: 400, B: 10, C: 10 } })).carregamento!;
    expect(c.sobrecarga).toBe(true);
    expect(c.repotencializar).toBeNull();
  });

  it('exatamente 100% não é sobrecarga (como no arquivo base: > 100)', () => {
    const c = diagnosticar(medicao({ kva: 75, correntes: { A: 196.8, B: 0, C: 0 } })).carregamento!;
    expect(c.percentual).toBeCloseTo(100, 6);
    expect(c.sobrecarga).toBe(false);
  });

  it('monofásico: a fase C não conta', () => {
    const c = diagnosticar(medicao({ classe: '115/230', kva: 10, correntes: { A: 40, B: 30, C: 999 }, tensoes: { A: 115, B: 115, C: 999 } })).carregamento!;
    expect(c.maior).toBe(40);
    expect(c.menosCarregadas).toEqual(['B']);
  });

  it('sem nenhuma corrente: não calcula o carregamento', () => {
    expect(diagnosticar(medicao()).carregamento).toBeNull();
  });
});

describe('fase sem leitura (campo vazio)', () => {
  it('tensão: fica fora da média (não manda elevar TAP à toa)', () => {
    const t = diagnosticar(medicao({ tensoes: { A: 127, B: 127, C: null } })).tensao!;
    expect(t.media).toBe(127);
    expect(t.fases).toEqual(['A', 'B']);
    expect(t.classificacao).toBe('ADEQUADA');
    expect(t.taps).toBe(0);
  });

  it('corrente: fica fora da comparação (não vira a "menos carregada")', () => {
    const c = diagnosticar(medicao({ correntes: { A: 90, B: 60, C: null } })).carregamento!;
    expect(c.maisCarregadas).toEqual(['A']);
    expect(c.menosCarregadas).toEqual(['B']);
  });

  it('só uma fase medida: não diz que estão equilibradas', () => {
    const c = diagnosticar(medicao({ correntes: { A: 90, B: null, C: null } })).carregamento!;
    expect(c.equilibradas).toBe(false);
    expect(redistribuicaoTexto(c)).toBe('Medir as outras fases');
  });

  it('zero medido continua valendo na corrente (fase sem carga)', () => {
    const c = diagnosticar(medicao({ correntes: { A: 90, B: 60, C: 0 } })).carregamento!;
    expect(c.menosCarregadas).toEqual(['C']);
  });
});

describe('tensão e TAP', () => {
  it('faixas do PRODIST nas bordas (127/220)', () => {
    expect(classificar('127/220', 117)).toBe('ADEQUADA');
    expect(classificar('127/220', 133)).toBe('ADEQUADA');
    expect(classificar('127/220', 116.9)).toBe('PRECÁRIA');
    expect(classificar('127/220', 110)).toBe('PRECÁRIA');
    expect(classificar('127/220', 135)).toBe('PRECÁRIA');
    expect(classificar('127/220', 109.9)).toBe('CRÍTICA');
    expect(classificar('127/220', 135.1)).toBe('CRÍTICA');
  });

  it('fase-fase do trifásico: 220 V e 380 V', () => {
    expect(classificar('127/220', 202, true)).toBe('ADEQUADA');
    expect(classificar('127/220', 232, true)).toBe('PRECÁRIA');
    expect(classificar('127/220', 190, true)).toBe('CRÍTICA');
    expect(classificar('220/380', 350, true)).toBe('ADEQUADA');
    expect(classificar('220/380', 400, true)).toBe('PRECÁRIA');
    expect(classificar('220/380', 330, true)).toBe('CRÍTICA');
  });

  it('fase-fase medida: média, classificação e TAP próprios; monofásico só AB', () => {
    const d = diagnosticar(medicao({ tensoesFF: { AB: 190, BC: 192, CA: null } }));
    expect(d.tensaoFF!.fases).toEqual(['AB', 'BC']);
    expect(d.tensaoFF!.media).toBe(191);
    expect(d.tensaoFF!.classificacao).toBe('PRECÁRIA');
    expect(d.tensaoFF!.taps).toBe(2); // 191 × 1,0437² = 208,1 ≥ 202
    expect(d.tensao!.classificacao).toBe('ADEQUADA'); // a fase-neutro segue a dela
    const mono = diagnosticar(medicao({ classe: '115/230', kva: 10, tensoes: { A: 115, B: 115, C: null }, tensoesFF: { AB: 230, BC: 999, CA: 999 } }));
    expect(mono.tensaoFF!.fases).toEqual(['AB']);
    expect(mono.tensaoFF!.classificacao).toBe('ADEQUADA');
    expect(diagnosticar(medicao()).tensaoFF).toBeNull(); // não medida
  });

  it('faixas 220/380 e 115/230', () => {
    expect(classificar('220/380', 202)).toBe('ADEQUADA');
    expect(classificar('220/380', 192)).toBe('PRECÁRIA');
    expect(classificar('220/380', 234)).toBe('CRÍTICA');
    expect(classificar('115/230', 106)).toBe('ADEQUADA');
    expect(classificar('115/230', 121.5)).toBe('PRECÁRIA');
    expect(classificar('115/230', 99)).toBe('CRÍTICA');
  });

  it('abaixo da faixa: elevar TAPs até entrar (cada TAP ≈ 4,37%)', () => {
    const t = diagnosticar(medicao({ tensoes: { A: 108, B: 108, C: 108 } })).tensao!;
    expect(t.classificacao).toBe('CRÍTICA');
    // 108 × 1,0437² = 117,6 ≥ 117 (1 TAP daria 112,7).
    expect(t.taps).toBe(2);
    expect(t.simulacao.map((s) => Number(s.tensao.toFixed(1)))).toEqual([112.7, 117.6, 122.8]);
  });

  it('acima da faixa: reduzir', () => {
    const t = diagnosticar(medicao({ tensoes: { A: 138, B: 138, C: 138 } })).tensao!;
    expect(t.taps).toBe(-1);
    expect(t.simulacao[0]!.taps).toBe(-1);
    expect(t.simulacao[0]!.tensao).toBeCloseTo(138 / 1.0437, 6);
  });

  it('dentro da faixa: sem ajuste; sem tensão informada: não calcula', () => {
    const t = diagnosticar(medicao()).tensao!;
    expect(t.taps).toBe(0);
    expect(t.simulacao).toEqual([]);
    expect(diagnosticar(medicao({ tensoes: { A: 0, B: 0, C: 0 } })).tensao).toBeNull();
  });
});

describe('texto do diagnóstico consolidado', () => {
  it('na ordem do arquivo base, com vírgula decimal', () => {
    const m = medicao({ kva: 75, correntes: { A: 250, B: 120, C: 100 }, tensoes: { A: 108, B: 108, C: 108 } });
    expect(textoDiagnostico(m, diagnosticar(m))).toBe(
      [
        'DIAGNÓSTICO',
        'Classe: Trifásico 127/220 V',
        'Transformador: 75 kVA',
        'Carregamento: 127,0%',
        'Redistribuição: FASE A -> FASE C',
        '',
        'REPOTENCIALIZAÇÃO',
        'Transformador Atual: 75 kVA',
        'Transformador Recomendado: 112,5 kVA',
        'Corrente Nominal: 295,2 A',
        '',
        'Tensão Média: 108,0 V',
        'Classificação: CRÍTICA',
        'Recomendação: ELEVAR 2 TAP(s)',
      ].join('\n'),
    );
  });

  it('fase-fase medida entra no fim do texto', () => {
    const m = medicao({ tensoesFF: { AB: 220, BC: 221, CA: 219 } });
    const t = textoDiagnostico(m, diagnosticar(m)).split('\n');
    expect(t.slice(-3)).toEqual(['Tensão Média Fase-Fase: 220,0 V', 'Classificação Fase-Fase: ADEQUADA', 'Recomendação Fase-Fase: Sem ajuste']);
  });

  it('sem medições: diz o que faltou em vez de NaN/Infinity', () => {
    const m = medicao({ tensoes: { A: 0, B: 0, C: 0 } });
    const t = textoDiagnostico(m, diagnosticar(m));
    expect(t).toContain('Carregamento: correntes não informadas');
    expect(t).toContain('Tensão: não informada');
    expect(t).not.toMatch(/NaN|Infinity/);
  });

  it('lerNumero: vírgula decimal, ponto de milhar; vazio = sem leitura (null); texto que não é número = NaN', () => {
    expect(lerNumero('12,5')).toBe(12.5);
    expect(lerNumero(' 7.25 ')).toBe(7.25);
    expect(lerNumero('1.050,5')).toBe(1050.5);
    expect(lerNumero('')).toBeNull();
    expect(lerNumero('  ')).toBeNull();
    expect(lerNumero('12A')).toBeNaN();
    expect(lerNumero('abc')).toBeNaN();
    expect(lerNumero('-5')).toBeNaN(); // corrente e tensão medidas não são negativas
  });
});
