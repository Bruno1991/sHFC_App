import { describe, expect, it } from 'vitest';
import { criarArmazem, type KeyValueStore, lerChave } from '../../../kit/web/armazem';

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

  it('sem acesso ao localStorage, ler não derruba a abertura', () => {
    const bloqueado: KeyValueStore = { getItem: () => { throw new DOMException('bloqueado', 'SecurityError'); }, setItem: () => undefined };
    expect(lerChave(bloqueado, 'teste:v1')).toBeNull();
    expect(armazem.loadData(bloqueado, { seq: 1, json: '{"versao":1,"nome":"do espelho"}' })).toEqual({ versao: 1, nome: 'do espelho' });
  });
});

