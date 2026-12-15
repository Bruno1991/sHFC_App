import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarArmazem, type KeyValueStore, lerChave, PRAZO_ILEGIVEL } from '../../../kit/web/armazem';

interface Dados {
  versao: 1;
  nome: string;
}

const memoria = (inicial: Record<string, string> = {}): KeyValueStore & { itens: Record<string, string> } => {
  const itens = { ...inicial };
  return { itens, getItem: (k) => itens[k] ?? null, setItem: (k, v) => void (itens[k] = v) };
};

const armazem = criarArmazem<Dados>(
  'teste:v1',
  (raw) => (raw && typeof raw === 'object' && (raw as Dados).versao === 1 ? { versao: 1, nome: String((raw as Dados).nome ?? '') } : undefined),
  () => ({ versao: 1, nome: '' }),
);

describe('armazém', () => {
  afterEach(() => vi.useRealTimers());
  it('dado ilegível fica guardado à parte: a primeira gravação não o perde', () => {
    const store = memoria({ 'teste:v1': '{"versao":2,"nome":"de uma versão nova"' });
    expect(armazem.loadData(store)).toEqual({ versao: 1, nome: '' });
    armazem.saveData(store, { versao: 1, nome: 'novo' });
    expect(store.itens['teste:v1:ilegivel']).toBe('{"versao":2,"nome":"de uma versão nova"');
    expect(JSON.parse(store.itens['teste:v1']!)).toEqual({ versao: 1, nome: 'novo' });
  });

  it('sem nada gravado ou com dado legível não cria a cópia', () => {
    const vazio = memoria();
    armazem.loadData(vazio);
    const legivel = memoria({ 'teste:v1': '{"versao":1,"nome":"x"}' });
    expect(armazem.loadData(legivel)).toEqual({ versao: 1, nome: 'x' });
    expect(vazio.itens['teste:v1:ilegivel']).toBeUndefined();
    expect(legivel.itens['teste:v1:ilegivel']).toBeUndefined();
  });

  it('sem espaço para o estado atual, a cópia do ilegível sai para dar lugar', () => {
    const store = memoria({ 'teste:v1': '{quebrado' });
    armazem.loadData(store);
    const setItem = store.setItem;
    store.setItem = (k, v) => {
      if (k === 'teste:v1' && store.itens['teste:v1:ilegivel']) throw new DOMException('cheio', 'QuotaExceededError');
      setItem(k, v);
    };
    expect(armazem.saveData(store, { versao: 1, nome: 'atual' })).toBe(true);
    expect(store.itens['teste:v1:ilegivel']).toBe('');
    expect(JSON.parse(store.itens['teste:v1']!)).toEqual({ versao: 1, nome: 'atual' });
  });

  it('dado ilegível com a cópia do IndexedDB legível: a cópia volta e o ilegível fica guardado à parte', () => {
    const store = memoria({ 'teste:v1': '{"versao":2,"nome":"mais novo"}', 'teste:v1:seq': '5' });
    expect(armazem.loadData(store, { seq: 3, json: '{"versao":1,"nome":"anterior"}' })).toEqual({ versao: 1, nome: 'anterior' });
    expect(store.itens['teste:v1:ilegivel']).toBe('{"versao":2,"nome":"mais novo"}');
  });

  it('a cópia do ilegível sai depois do prazo (e as fotos dela com ela)', () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const store = memoria({ 'teste:v1': '{quebrado' });
    armazem.loadData(store);
    armazem.saveData(store, { versao: 1, nome: 'novo' });
    vi.setSystemTime(1_000_000 + PRAZO_ILEGIVEL);
    armazem.loadData(store);
    expect(store.itens['teste:v1:ilegivel']).toBe('{quebrado');
    vi.setSystemTime(1_000_001 + PRAZO_ILEGIVEL);
    armazem.loadData(store);
    expect(store.itens['teste:v1:ilegivel']).toBe('');
  });

  it('cópia sem data (de antes do prazo) começa a contar ao abrir', () => {
    vi.useFakeTimers({ now: 5_000 });
    const store = memoria({ 'teste:v1': '{"versao":1,"nome":"x"}', 'teste:v1:ilegivel': '{velho' });
    armazem.loadData(store);
    expect(store.itens['teste:v1:ilegivel:em']).toBe('5000');
    expect(store.itens['teste:v1:ilegivel']).toBe('{velho');
  });

  it('data da cópia no futuro (relógio que voltou) recomeça a contar, sem apagar', () => {
    vi.useFakeTimers({ now: 5_000 });
    const store = memoria({ 'teste:v1': '{"versao":1,"nome":"x"}', 'teste:v1:ilegivel': '{velho', 'teste:v1:ilegivel:em': String(5_000 + PRAZO_ILEGIVEL * 3) });
    armazem.loadData(store);
    expect(store.itens['teste:v1:ilegivel:em']).toBe('5000');
    expect(store.itens['teste:v1:ilegivel']).toBe('{velho');
  });

  it('sem acesso ao localStorage, ler não derruba a abertura', () => {
    const bloqueado: KeyValueStore = { getItem: () => { throw new DOMException('bloqueado', 'SecurityError'); }, setItem: () => undefined };
    expect(lerChave(bloqueado, 'teste:v1')).toBeNull();
    expect(armazem.loadData(bloqueado, { seq: 1, json: '{"versao":1,"nome":"do espelho"}' })).toEqual({ versao: 1, nome: 'do espelho' });
  });
});

