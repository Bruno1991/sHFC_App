import type { KeyValueStore } from './armazem';
import { type Esquema, INVALIDO, lista, montar, texto } from './esquema';
import { noHub } from './platform';

/**
 * O que a Folha de Produção deixa para as outras ferramentas dentro do hub: a equipe e as OSs do turno aberto. Contrato
 * estável entre módulos que se atualizam separados: a Folha monta isto a partir do formato dela e quem lê não conhece o
 * formato da Folha. Só existe no hub (no app separado e no navegador cada ferramenta tem o próprio espaço e não vê as
 * outras): fora dele, gravar não faz nada e ler devolve null.
 */
export interface MedicoesOS {
  correntes: { A: string; B: string; C: string };
  neutro: string;
  /** Fase-neutro. */
  tensoes: { A: string; B: string; C: string };
  tensoesFF: { AB: string; BC: string; CA: string };
}

export interface OSDoTurno {
  /** '' = OS sem número (S/N). */
  numero: string;
  tipo: 'COMERCIAL' | 'OCORRENCIA';
  utm: string;
  /** Correntes e tensões medidas na OS ('' = não medido). */
  medicoes: MedicoesOS;
}

export interface TurnoCompartilhado {
  /** Equipe do turno aberto (sem turno, a do último). */
  equipe: string;
  /** A OS em preenchimento primeiro, depois as concluídas da mais recente para a mais antiga. */
  oss: OSDoTurno[];
}

const CHAVE = 'ferramentas:turno';

/** Lê só os campos pedidos, como texto. */
const textos =
  <K extends string>(...chaves: K[]) =>
  (v: unknown): Record<K, string> => {
    const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
    return Object.fromEntries(chaves.map((k) => [k, texto(o[k])])) as Record<K, string>;
  };

const MEDICOES: Esquema<MedicoesOS> = {
  correntes: textos('A', 'B', 'C'),
  neutro: texto,
  tensoes: textos('A', 'B', 'C'),
  tensoesFF: textos('AB', 'BC', 'CA'),
};

const OS: Esquema<OSDoTurno> = {
  numero: texto,
  tipo: (v) => (v === 'COMERCIAL' || v === 'OCORRENCIA' ? v : INVALIDO),
  utm: texto,
  medicoes: (v) => montar(MEDICOES, v && typeof v === 'object' ? v : {})!,
};

const TURNO: Esquema<TurnoCompartilhado> = { equipe: texto, oss: (v) => lista(OS, v) };

const doHub = (): KeyValueStore | null => (noHub ? localStorage : null);

/** Grava só se mudou (a Folha chama a cada gravação dela). Sem espaço: quem lê vê o anterior. */
export function gravarTurno(turno: TurnoCompartilhado, store: KeyValueStore | null = doHub()): void {
  if (!store) return;
  try {
    const json = JSON.stringify(turno);
    if (store.getItem(CHAVE) !== json) store.setItem(CHAVE, json);
  } catch {
    // sem espaço no aparelho
  }
}

/** O turno que a Folha deixou, ou null (fora do hub, Folha nunca aberta ou dado ilegível). */
export function lerTurno(store: KeyValueStore | null = doHub()): TurnoCompartilhado | null {
  if (!store) return null;
  try {
    const raw = store.getItem(CHAVE);
    return raw === null ? null : (montar(TURNO, JSON.parse(raw)) ?? null);
  } catch {
    return null;
  }
}

/** Há alguma medida nesta OS. */
export function temMedicao(m: MedicoesOS): boolean {
  return [...Object.values(m.correntes), m.neutro, ...Object.values(m.tensoes), ...Object.values(m.tensoesFF)].some((v) => v.trim() !== '');
}
