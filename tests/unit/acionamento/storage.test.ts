import { describe, expect, it } from 'vitest';
import { acionamentoVazio, estaVazio, OUTRO, type Acionamento } from '../../../modulos/acionamento/domain/formulario';
import type { KeyValueStore } from '../../../comum/armazem';
import { type Estado, HISTORICO_KEPT, idsGravados, reabrirDados, type Registro as RegistroDe, saiAoFinalizar } from '../../../comum/registros';
import { registros, STORAGE_KEY } from '../../../modulos/acionamento/storage';

const { emptyData, finalizarDados, lerSeq, limparDados, loadData, saveData } = registros;
const SEQ_KEY = `${STORAGE_KEY}:seq`;
type AppData = Estado<Acionamento>;
type Registro = RegistroDe<Acionamento>;

function memoria(inicial: Record<string, string> = {}): KeyValueStore & { dados: Map<string, string> } {
  const dados = new Map(Object.entries(inicial));
  return { dados, getItem: (k) => dados.get(k) ?? null, setItem: (k, v) => void dados.set(k, v) };
}

const preenchido = (ocorrencia: string): Acionamento => ({ ...acionamentoVazio('5569'), ocorrencia, equipe: 'E1', endereco: 'Rua', acesso: { opcao: 'Fácil acesso', outro: '' } });

function registro(id: string, finalizadoEm: string): Registro {
  return { id, dados: preenchido(id), finalizadoEm, baixadaEm: '', fotos: 0 };
}

describe('gravação do estado', () => {
  it('ida e volta sem perder nada', () => {
    const store = memoria();
    const d: AppData = {
      ...emptyData(),
      rascunho: {
        ...acionamentoVazio('5569'),
        casos: ['Condutor', 'Poste'],
        confirmacoes: ['Sim', '', 'N/A', 'Não', ''],
        ocorrencia: '9',
        acesso: { opcao: OUTRO, outro: 'Barco' },
        bitola: { opcao: '4/0 AWG', outro: 'guardado' },
      },
      historico: [{ ...registro('a', '2026-12-10T10:00:00.000Z'), baixadaEm: '2026-12-10T11:00:00.000Z', fotos: 3 }],
    };
    expect(saveData(store, d)).toBe(true);
    expect(loadData(store)).toEqual(d);
    expect(lerSeq(store)).toBe(1);
  });

  it('ilegível, de outra versão ou ausente: estado vazio, sem gravar por cima', () => {
    expect(loadData(memoria())).toEqual(emptyData());
    for (const raw of ['{quebrado', '[]', JSON.stringify({ versao: 99, rascunho: { ocorrencia: '1' } })]) {
      const store = memoria({ [STORAGE_KEY]: raw });
      expect(loadData(store)).toEqual(emptyData());
      expect(store.dados.get(STORAGE_KEY)).toBe(raw);
    }
  });

  it('valores impossíveis são descartados campo a campo, e o resultado é regravado no formato atual', () => {
    const raw = JSON.stringify({
      versao: 1,
      rascunho: {
        casos: ['Poste', 'Inventado', 'Poste', 3],
        confirmacoes: ['Talvez', 'Não'],
        ocorrencia: 42,
        equipe: 'E1',
        acesso: { opcao: 'Teleporte', outro: 7 },
        bitola: { opcao: OUTRO, outro: '25 mm²' },
        comunicacao: 'Rádio',
      },
      historico: [{ id: 'x', dados: {}, finalizadoEm: '2026-12-10T10:00:00.000Z', baixadaEm: 5, fotos: -1 }, 'lixo'],
      reaberta: 'lixo',
    });
    const store = memoria({ [STORAGE_KEY]: raw });
    const { rascunho: a, historico, reaberta } = loadData(store);
    expect(a.casos).toEqual(['Poste']);
    expect(a.confirmacoes).toEqual(['', 'Não', '', '', '']);
    expect(a.ocorrencia).toBe('');
    expect(a.equipe).toBe('E1');
    expect(a.acesso).toEqual({ opcao: '', outro: '' });
    expect(a.bitola).toEqual({ opcao: OUTRO, outro: '25 mm²' });
    expect(a.comunicacao).toEqual([]);
    expect(historico).toEqual([{ id: 'x', dados: acionamentoVazio(), finalizadoEm: '2026-12-10T10:00:00.000Z', baixadaEm: '', fotos: 0 }]);
    expect(reaberta).toBeNull();
    expect(store.dados.get(STORAGE_KEY)).not.toBe(raw);
  });

  it('o espelho do IndexedDB vale quando é mais novo ou o localStorage sumiu', () => {
    const novo = { ...emptyData(), rascunho: preenchido('77') };
    const espelho = { seq: 5, json: JSON.stringify(novo) };
    expect(loadData(memoria(), espelho)).toEqual(novo);
    const antigo = memoria({ [STORAGE_KEY]: JSON.stringify(emptyData()), [SEQ_KEY]: '4' });
    expect(loadData(antigo, espelho)).toEqual(novo);
    expect(lerSeq(antigo)).toBe(6); // regravou continuando a contagem do espelho
    const atual = memoria({ [STORAGE_KEY]: JSON.stringify(emptyData()), [SEQ_KEY]: '9' });
    expect(loadData(atual, espelho)).toEqual(emptyData());
  });

  it('localStorage recusando: avisa (false)', () => {
    const cheio: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('cota', 'QuotaExceededError');
      },
    };
    expect(saveData(cheio, emptyData())).toBe(false);
  });
});

describe('fotos de um estado que esta versão não entende', () => {
  it('os ids citados continuam conhecidos (as fotos não são apagadas na abertura)', () => {
    const futuro = JSON.stringify({ versao: 2, historico: [{ id: 'a-1', dados: {} }], reaberta: { id: 'b-2' } });
    expect(loadData(memoria({ [STORAGE_KEY]: futuro }))).toEqual(emptyData());
    expect(idsGravados(futuro, null, undefined)).toEqual(['a-1', 'b-2']);
  });
});

describe('finalizar, editar e limpar', () => {
  it('finalizar: vai para o topo do histórico e o formulário volta vazio com o número do WhatsApp', () => {
    const d = { ...emptyData(), rascunho: preenchido('1') };
    expect(finalizarDados(d, 'n1', '2026-12-11T08:00:00.000Z', 2)).toEqual([]);
    expect(d.historico).toEqual([{ id: 'n1', dados: preenchido('1'), finalizadoEm: '2026-12-11T08:00:00.000Z', baixadaEm: '', fotos: 2 }]);
    expect(d.rascunho).toEqual(acionamentoVazio('5569'));
    expect(estaVazio(d.rascunho)).toBe(true);
  });

  it(`histórico cheio (${HISTORICO_KEPT}): o mais antigo sai, e as fotos dele são devolvidas para apagar`, () => {
    const d: AppData = { ...emptyData(), historico: Array.from({ length: HISTORICO_KEPT }, (_, i) => registro(`r${i}`, `2026-12-${String(10 - i).padStart(2, '0')}`)) };
    const sai = saiAoFinalizar(d);
    expect(sai?.id).toBe(`r${HISTORICO_KEPT - 1}`);
    d.rascunho = preenchido('novo');
    expect(finalizarDados(d, 'novo', '2026-12-11', 0)).toEqual([sai?.id]);
    expect(d.historico).toHaveLength(HISTORICO_KEPT);
    expect(d.historico[0]?.id).toBe('novo');
  });

  it('editar e finalizar de novo: o corrigido volta ao topo e as fotos da versão antiga são devolvidas', () => {
    const r = registro('velho', '2026-12-09');
    const d: AppData = { ...emptyData(), historico: [registro('outro', '2026-12-10'), r] };
    reabrirDados(d, r);
    expect(d.rascunho).toEqual(r.dados);
    expect(d.historico.map((x) => x.id)).toEqual(['outro']);
    expect(d.reaberta).toBe(r);
    expect(finalizarDados(d, 'corrigido', '2026-12-11', 1)).toEqual(['velho']);
    expect(d.historico.map((x) => x.id)).toEqual(['corrigido', 'outro']);
    expect(d.reaberta).toBeNull();
  });

  it('limpar durante a correção: o original volta ao histórico no lugar dele pela data', () => {
    const r = registro('meio', '2026-12-09');
    const d: AppData = { ...emptyData(), historico: [registro('novo', '2026-12-10'), r, registro('velho', '2026-12-08')] };
    reabrirDados(d, r);
    d.rascunho = { ...d.rascunho, equipe: 'mudou' };
    limparDados(d);
    expect(d.historico.map((x) => x.id)).toEqual(['novo', 'meio', 'velho']);
    expect(d.historico[1]).toEqual(r);
    expect(d.reaberta).toBeNull();
    expect(d.rascunho).toEqual(acionamentoVazio('5569'));
  });
});
