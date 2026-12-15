import type { KeyValueStore } from './armazem';
import { type Esquema, INVALIDO, lista, montar, texto } from './esquema';
import { noHub } from './platform';

/**
 * O que a Folha de Produção deixa para as outras ferramentas dentro do hub: a equipe e as OSs do turno aberto. Contrato
 * estável entre módulos que se atualizam separados: a Folha monta isto a partir do formato dela e quem lê não conhece o
 * formato da Folha (mudar: só acrescentar campos). Só existe no hub (no app separado e no navegador cada ferramenta tem
 * o próprio espaço e não vê as outras): fora dele, gravar não faz nada e ler devolve null.
 */
export interface OSDoTurno {
  /** '' = OS sem número (S/N). */
  numero: string;
  tipo: 'COMERCIAL' | 'OCORRENCIA';
  /** '' = a UTM não foi pega na Folha. */
  utm: string;
}

/** O cabeçalho do turno, para a Apresentação de Equipe. Só vem da Folha 1.4.33 em diante. */
export interface CabecalhoDoTurno {
  /** O eletricista 1 e, na dupla, o 2 (só os nomes preenchidos). */
  eletricistas: string[];
  /** HH:MM; '' = não preenchido. */
  horaInicio: string;
  horaFim: string;
  /** Número da viatura (a frota). */
  viatura: string;
  /** As bodycams preenchidas, uma por eletricista. */
  bodycams: string[];
}

export interface TurnoCompartilhado {
  /** Equipe do turno aberto (sem turno, a do último). */
  equipe: string;
  /** A OS em preenchimento primeiro, depois as concluídas da mais recente para a mais antiga. */
  oss: OSDoTurno[];
  /** Ausente nas Folhas anteriores à 1.4.33 e enquanto não houver turno nenhum. */
  cabecalho?: CabecalhoDoTurno;
}

const CHAVE = 'ferramentas:turno';

const OS: Esquema<OSDoTurno> = {
  numero: texto,
  tipo: (v) => (v === 'COMERCIAL' || v === 'OCORRENCIA' ? v : INVALIDO),
  utm: texto,
};

/** Lista de textos: o que não é texto, ou está em branco, sai. */
const textos = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : []);

const CABECALHO: Esquema<CabecalhoDoTurno> = { eletricistas: textos, horaInicio: texto, horaFim: texto, viatura: texto, bodycams: textos };

const TURNO: Esquema<TurnoCompartilhado> = { equipe: texto, oss: (v) => lista(OS, v), cabecalho: (v) => montar(CABECALHO, v) };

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

/**
 * Equipe que um formulário recebe ao abrir: a do turno da Folha, se ele for novo e estiver vazio. Na correção de um
 * registro do histórico vale a equipe daquele dia, e o que já foi digitado fica.
 */
export function equipeAoAbrir(turno: TurnoCompartilhado | null, novoEVazio: boolean): string | null {
  return novoEVazio && turno?.equipe ? turno.equipe : null;
}

/** Formulário que recebe a equipe da Folha. `equipeDaFolha`: a que entrou sozinha (campo opcional no gravado). */
export interface ComEquipe {
  equipe: string;
  equipeDaFolha?: string;
}

/** Leitor de `equipeDaFolha` para o esquema de cada app. */
export const lerEquipeDaFolha = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

/**
 * O formulário como conta para dizer se está em uso (Editar do histórico, Finalizar): a equipe que veio sozinha da Folha
 * (a marcada em `equipeDaFolha`, mesmo de um turno que já mudou, ou a do turno atual) não conta; outra, digitada, conta.
 * `equipeDaFolha` nunca conta. Fora do hub, sem nada marcado, nada muda.
 */
export function semEquipeDaFolha<T extends ComEquipe>(d: T, turno: TurnoCompartilhado | null = lerTurno()): T {
  const equipe = d.equipe.trim();
  const daFolha = equipe !== '' && (equipe === d.equipeDaFolha || equipe === turno?.equipe);
  if (!daFolha && d.equipeDaFolha === undefined) return d;
  // Mesma ordem de campos (há app que compara o JSON com o vazio); `undefined` some do JSON.
  return { ...d, equipe: daFolha ? '' : d.equipe, equipeDaFolha: undefined };
}

/**
 * Ao abrir (`novo`: não é correção do histórico): formulário vazio, sem contar a equipe que veio da Folha, recebe a
 * equipe do turno, marcada em `equipeDaFolha`. Assim a de um turno anterior também é trocada; digitada à mão, fica.
 */
export function receberEquipe<T extends ComEquipe>(d: T, novo: boolean, estaVazio: (d: T) => boolean, turno = lerTurno()): void {
  const equipe = equipeAoAbrir(turno, novo && estaVazio(semEquipeDaFolha(d, turno)));
  if (equipe) Object.assign(d, { equipe, equipeDaFolha: equipe });
}

/** As ocorrências do turno que dá para escolher: com número (sem repetir) ou, sem número, com a UTM. */
export function ocorrencias(turno: TurnoCompartilhado | null): OSDoTurno[] {
  const vistos = new Set<string>();
  return (turno?.oss ?? []).filter((o) => {
    if (o.tipo !== 'OCORRENCIA' || !(o.numero || o.utm)) return false;
    if (!o.numero) return true;
    if (vistos.has(o.numero)) return false;
    vistos.add(o.numero);
    return true;
  });
}

/** Como a ocorrência aparece na lista: o número, ou "S/N · UTM". */
export const rotuloOcorrencia = (o: OSDoTurno): string => o.numero || `S/N · ${o.utm}`;

/**
 * Endereço depois de escolher a ocorrência `os`: o que foi digitado fica (no Acionamento é também "como chegar lá") e só
 * a linha da UTM muda: sai a UTM de outra ocorrência da Folha escolhida antes e entra a desta, por último. Sem UTM na
 * Folha, fica só o digitado.
 */
export function enderecoDa(os: OSDoTurno, atual: string, turno: TurnoCompartilhado): string {
  const digitado = semUtm(atual, turno.oss.map((o) => o.utm));
  return [...(digitado ? [digitado] : []), ...(os.utm ? [os.utm] : [])].join('\n');
}

/** O endereço sem as linhas que são uma destas UTMs (e sem linhas em branco no fim). */
export function semUtm(atual: string, utms: readonly string[]): string {
  const tirar = new Set(utms.filter(Boolean));
  const linhas = atual.split('\n').filter((l) => !tirar.has(l.trim()));
  while (linhas.length && !linhas.at(-1)!.trim()) linhas.pop();
  return linhas.join('\n');
}
