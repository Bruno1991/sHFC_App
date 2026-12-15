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

export interface TurnoCompartilhado {
  /** Equipe do turno aberto (sem turno, a do último). */
  equipe: string;
  /** A OS em preenchimento primeiro, depois as concluídas da mais recente para a mais antiga. */
  oss: OSDoTurno[];
}

const CHAVE = 'ferramentas:turno';

const OS: Esquema<OSDoTurno> = {
  numero: texto,
  tipo: (v) => (v === 'COMERCIAL' || v === 'OCORRENCIA' ? v : INVALIDO),
  utm: texto,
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

/**
 * Equipe que um formulário recebe ao abrir: a do turno da Folha, se ele for novo e estiver vazio. Na correção de um
 * registro do histórico vale a equipe daquele dia, e o que já foi digitado fica.
 */
export function equipeAoAbrir(turno: TurnoCompartilhado | null, novoEVazio: boolean): string | null {
  return novoEVazio && turno?.equipe ? turno.equipe : null;
}

/**
 * O formulário como conta para dizer se está em uso (Editar do histórico, Finalizar): a equipe que veio sozinha da Folha
 * não conta; outra, digitada, conta. Fora do hub (sem turno) nada muda.
 */
export function semEquipeDaFolha<T extends { equipe: string }>(d: T, turno: TurnoCompartilhado | null = lerTurno()): T {
  return turno?.equipe && d.equipe.trim() === turno.equipe ? { ...d, equipe: '' } : d;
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
