import { gravarTurno, lerTurno, temMedicao, type TurnoCompartilhado } from 'kit-campo/turno';
import { expect, it } from 'vitest';

function memoria() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

const medicoes = { correntes: { A: '12', B: '', C: '' }, neutro: '', tensoes: { A: '', B: '', C: '' }, tensoesFF: { AB: '', BC: '', CA: '' } };
const turno: TurnoCompartilhado = { equipe: 'EQ01', oss: [{ numero: '123', tipo: 'COMERCIAL', utm: '20L 1 2', medicoes }] };

it('fora do hub não grava nem lê', () => {
  gravarTurno(turno);
  expect(lerTurno()).toBeNull();
});

it('lê o que gravou', () => {
  const s = memoria();
  gravarTurno(turno, s);
  expect(lerTurno(s)).toEqual(turno);
});

it('dado de outra versão: OS de tipo desconhecido sai, campo que falta volta vazio', () => {
  const s = memoria();
  s.setItem('ferramentas:turno', JSON.stringify({ equipe: 'EQ', oss: [{ numero: '1', tipo: 'X' }, { numero: '2', tipo: 'OCORRENCIA' }], novo: 1 }));
  const t = lerTurno(s)!;
  expect(t.oss).toHaveLength(1);
  expect(t.oss[0]).toMatchObject({ numero: '2', utm: '' });
  expect(temMedicao(t.oss[0]!.medicoes)).toBe(false);
  s.setItem('ferramentas:turno', '{ruim');
  expect(lerTurno(s)).toBeNull();
});

it('temMedicao', () => expect(temMedicao(medicoes)).toBe(true));
