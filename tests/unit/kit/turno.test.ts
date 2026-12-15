import { enderecoDa, gravarTurno, lerTurno, ocorrencias, receberEquipe, rotuloOcorrencia, semEquipeDaFolha, semUtm, type TurnoCompartilhado } from 'kit-campo/turno';
import { describe, expect, it } from 'vitest';

function memoria() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

const turno: TurnoCompartilhado = {
  equipe: 'EQ01',
  oss: [
    { numero: '900', tipo: 'COMERCIAL', utm: '20L 9 9' },
    { numero: '123', tipo: 'OCORRENCIA', utm: '20L 1 1' },
    { numero: '', tipo: 'OCORRENCIA', utm: '20L 2 2' },
    { numero: '', tipo: 'OCORRENCIA', utm: '' },
    { numero: '456', tipo: 'OCORRENCIA', utm: '' },
    { numero: '123', tipo: 'OCORRENCIA', utm: '20L 3 3' },
  ],
};

describe('turno da Folha no hub', () => {
  it('fora do hub não grava nem lê', () => {
    gravarTurno(turno);
    expect(lerTurno()).toBeNull();
  });

  it('lê o que gravou; de outra versão, OS de tipo desconhecido sai e campo novo é ignorado', () => {
    const s = memoria();
    gravarTurno(turno, s);
    expect(lerTurno(s)).toEqual(turno);
    s.setItem('ferramentas:turno', JSON.stringify({ equipe: 'EQ', oss: [{ numero: '1', tipo: 'X' }, { numero: '2', tipo: 'OCORRENCIA', novo: 1 }] }));
    expect(lerTurno(s)).toEqual({ equipe: 'EQ', oss: [{ numero: '2', tipo: 'OCORRENCIA', utm: '' }] });
    s.setItem('ferramentas:turno', '{ruim');
    expect(lerTurno(s)).toBeNull();
  });

  it('cabeçalho do turno: opcional (Folha antiga não manda); ilegível sai, lista sem texto em branco', () => {
    const s = memoria();
    const cabecalho = { eletricistas: ['JOÃO', 'PEDRO'], horaInicio: '09:00', horaFim: '18:00', viatura: '3152', bodycams: ['77'] };
    gravarTurno({ ...turno, cabecalho }, s);
    expect(lerTurno(s)?.cabecalho).toEqual(cabecalho);
    s.setItem('ferramentas:turno', JSON.stringify({ equipe: 'EQ', oss: [], cabecalho: { eletricistas: ['A', '', 3], viatura: 9, bodycams: 'x' } }));
    expect(lerTurno(s)).toEqual({ equipe: 'EQ', oss: [], cabecalho: { eletricistas: ['A'], horaInicio: '', horaFim: '', viatura: '', bodycams: [] } });
    s.setItem('ferramentas:turno', JSON.stringify({ equipe: 'EQ', oss: [], cabecalho: 'ruim' }));
    expect(lerTurno(s)).toEqual({ equipe: 'EQ', oss: [] });
  });

  it('ocorrências: só ocorrência, sem repetir número, S/N só com UTM', () => {
    expect(ocorrencias(turno).map(rotuloOcorrencia)).toEqual(['123', 'S/N · 20L 2 2', '456']);
    expect(ocorrencias(null)).toEqual([]);
  });

  it('endereço: o digitado fica e só a linha da UTM da Folha muda', () => {
    const [oc123, sn, oc456] = ocorrencias(turno);
    expect(enderecoDa(oc123!, '', turno)).toBe('20L 1 1');
    expect(enderecoDa(oc123!, 'Rua A, após a ponte', turno)).toBe('Rua A, após a ponte\n20L 1 1');
    expect(enderecoDa(sn!, 'Rua A, após a ponte\n20L 1 1', turno)).toBe('Rua A, após a ponte\n20L 2 2');
    expect(enderecoDa(oc456!, '20L 1 1', turno)).toBe('');
    expect(enderecoDa(oc456!, 'Rua A\n20L 2 2\n', turno)).toBe('Rua A');
  });

  it('semUtm tira só as UTMs pedidas; a digitada como referência fica', () => {
    expect(semUtm('Rua A\n20L 1 1\n20L 2 2', ['20L 1 1'])).toBe('Rua A\n20L 2 2');
    expect(semUtm('20L 1 1\n', ['20L 1 1', ''])).toBe('');
    expect(semUtm('Rua A', [''])).toBe('Rua A');
  });

  it('semEquipeDaFolha: a equipe que veio da Folha não conta; outra, e fora do hub, conta', () => {
    expect(semEquipeDaFolha({ equipe: 'EQ01', x: 1 }, turno)).toEqual({ equipe: '', x: 1 });
    expect(semEquipeDaFolha({ equipe: 'OUTRA' }, turno)).toEqual({ equipe: 'OUTRA' });
    expect(semEquipeDaFolha({ equipe: 'EQ01' }, null)).toEqual({ equipe: 'EQ01' });
  });

  it('semEquipeDaFolha: a marcada como vinda da Folha não conta nem depois de o turno mudar; trocada à mão, conta', () => {
    expect(semEquipeDaFolha({ equipe: 'EQ00', equipeDaFolha: 'EQ00', x: 1 }, turno)).toEqual({ equipe: '', x: 1 });
    expect(semEquipeDaFolha({ equipe: 'EQ00', equipeDaFolha: 'EQ00' }, null)).toEqual({ equipe: '' });
    expect(semEquipeDaFolha({ equipe: 'MINHA', equipeDaFolha: 'EQ00' }, turno)).toEqual({ equipe: 'MINHA' });
  });

  it('receberEquipe: vazio recebe a do turno (e troca a de um turno anterior); digitada ou correção, fica', () => {
    const vazio = (d: { equipe: string; x: string }) => !d.equipe && !d.x;
    const novo = { equipe: '', x: '' };
    receberEquipe(novo, true, vazio, turno);
    expect(novo).toEqual({ equipe: 'EQ01', equipeDaFolha: 'EQ01', x: '' });
    const velho = { equipe: 'EQ00', equipeDaFolha: 'EQ00', x: '' };
    receberEquipe(velho, true, vazio, turno);
    expect(velho).toEqual({ equipe: 'EQ01', equipeDaFolha: 'EQ01', x: '' });
    const digitada = { equipe: 'MINHA', x: '' };
    receberEquipe(digitada, true, vazio, turno);
    expect(digitada).toEqual({ equipe: 'MINHA', x: '' });
    const correcao = { equipe: '', x: '' };
    receberEquipe(correcao, false, vazio, turno);
    expect(correcao).toEqual({ equipe: '', x: '' });
  });
});
