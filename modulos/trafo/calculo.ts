/**
 * Diagnóstico de transformador (base: design/Diagnostico_Transformador_Atualizado.html). Puro: sem DOM, sem storage.
 * - Carregamento: maior corrente de fase ÷ corrente nominal do trafo; fases mais e menos carregadas; repotencialização
 *   (o menor trafo da classe que aguenta a maior fase) quando passa de 100%.
 * - Tensão: média das tensões fase-neutro e, se medidas, das fase-fase, cada uma classificada pelas faixas do PRODIST
 *   Módulo 8 (adequada/precária/crítica), e quantos TAPs elevar ou reduzir para voltar à faixa adequada (cada TAP ≈
 *   4,37%; vale igual para fase-neutro e fase-fase).
 * Corrente nominal pela fórmula (decisão do Bruno, 27/11/2026): monofásico I = kVA·1000/V fase-fase (230 V: o trafo monofásico de três fios alimenta entre as duas fases); trifásico I = kVA·1000/(√3·V de linha).
 */

/** Monofásico (fases A e B, 3 fios) ou trifásico (A, B e C). */
type Sistema = 'MONO' | 'TRI';
export type Classe = '115/230' | '127/220' | '220/380';
export type Fase = 'A' | 'B' | 'C';
/** Tensão fase-fase medida entre duas fases. */
export type ParFF = 'AB' | 'BC' | 'CA';

type Faixa = readonly [number, number];

interface DadosClasse {
  sistema: Sistema;
  /** Tensão fase-neutro de referência (só o exemplo dos campos: nunca entra como medida). */
  vFase: number;
  /** Tensão fase-fase nominal: a da corrente nominal (monofásico: entre A e B; trifásico: de linha). */
  vLinha: number;
  kvas: readonly number[];
  /** Faixas do PRODIST [mínimo, máximo]: adequada e precária, fase-neutro e fase-fase (fora da precária = crítica). */
  adequada: Faixa;
  precaria: Faixa;
  adequadaFF: Faixa;
  precariaFF: Faixa;
}

const MONO_KVAS = [5, 10, 15, 25, 30] as const;
const TRI_KVAS = [30, 45, 75, 112.5, 150] as const;

/**
 * Faixas do PRODIST Módulo 8, Anexo 8.A (tensão nominal até 1 kV): 220/127 e 380/220 conferidas com a cartilha de
 * nível de tensão da Energisa; 230/115 da tabela do anexo (conferir com o PDF do PRODIST).
 */
export const CLASSES: Record<Classe, DadosClasse> = {
  '115/230': { sistema: 'MONO', vFase: 115, vLinha: 230, kvas: MONO_KVAS, adequada: [106, 121], precaria: [100, 122], adequadaFF: [212, 242], precariaFF: [200, 244] },
  '127/220': { sistema: 'TRI', vFase: 127, vLinha: 220, kvas: TRI_KVAS, adequada: [117, 133], precaria: [110, 135], adequadaFF: [202, 231], precariaFF: [191, 233] },
  '220/380': { sistema: 'TRI', vFase: 220, vLinha: 380, kvas: TRI_KVAS, adequada: [202, 231], precaria: [191, 233], adequadaFF: [350, 399], precariaFF: [331, 403] },
};

export const ORDEM_CLASSES: readonly Classe[] = ['115/230', '127/220', '220/380'];
const SISTEMA_ROTULO: Record<Sistema, string> = { MONO: 'Monofásico', TRI: 'Trifásico' };

/** Fases e pares fase-fase de cada sistema. */
const FASES_DO_SISTEMA: Record<Sistema, readonly Fase[]> = { MONO: ['A', 'B'], TRI: ['A', 'B', 'C'] };
const PARES_DO_SISTEMA: Record<Sistema, readonly ParFF[]> = { MONO: ['AB'], TRI: ['AB', 'BC', 'CA'] };

/** "Trifásico 127/220 V". */
export const rotuloClasse = (c: Classe) => `${SISTEMA_ROTULO[CLASSES[c].sistema]} ${c} V`;
export const fasesDe = (c: Classe) => FASES_DO_SISTEMA[CLASSES[c].sistema];
export const paresDe = (c: Classe) => PARES_DO_SISTEMA[CLASSES[c].sistema];

/** Fator de cada TAP do transformador de distribuição (≈ 4,37%). */
export const FATOR_TAP = 1.0437;

const arred1 = (n: number) => Math.round(n * 10) / 10;

/** Corrente nominal (A) do trafo de `kva` na classe, com uma casa. */
export function correnteNominal(classe: Classe, kva: number): number {
  const c = CLASSES[classe];
  return arred1((kva * 1000) / (c.sistema === 'TRI' ? Math.sqrt(3) * c.vLinha : c.vLinha));
}

/** Leitura de um campo: null = não medido (campo vazio). */
export type Leitura = number | null;

export interface Medicao {
  classe: Classe;
  kva: number;
  /** Correntes (A) por fase; a fase C não existe no monofásico (ignorada). Fase sem leitura não entra no cálculo. */
  correntes: Record<Fase, Leitura>;
  neutro: Leitura;
  /** Tensões fase-neutro (V): AN, BN, CN. Fase sem leitura não entra na média. */
  tensoes: Record<Fase, Leitura>;
  /** Tensões fase-fase (V): AB, BC, CA (monofásico: só AB). Opcionais. */
  tensoesFF: Record<ParFF, Leitura>;
}

export interface Carregamento {
  nominal: number;
  /** Maior corrente de fase (a "crítica"). */
  maior: number;
  percentual: number;
  maisCarregadas: Fase[];
  menosCarregadas: Fase[];
  /** Duas ou mais fases medidas, todas com a mesma corrente: não há o que redistribuir. */
  equilibradas: boolean;
  neutro: Leitura;
  /** Acima de 100%: o trafo recomendado (menor da classe com nominal acima da maior fase), ou null se nenhum aguenta. */
  repotencializar: { kva: number; nominal: number } | null;
  sobrecarga: boolean;
}

export type Classificacao = 'ADEQUADA' | 'PRECÁRIA' | 'CRÍTICA';

export interface AjusteTensao {
  media: number;
  /** O que entrou na média: fases (A, B...) ou pares fase-fase (AB, BC...), os com leitura. */
  fases: string[];
  classificacao: Classificacao;
  /** Faixa adequada usada (fase-neutro ou fase-fase). */
  adequada: Faixa;
  /** TAPs a mudar: + elevar, − reduzir, 0 sem ajuste. */
  taps: number;
  /** Tensão simulada com 1, 2 e 3 TAPs no sentido do ajuste (vazio sem ajuste). */
  simulacao: { taps: number; tensao: number }[];
}

export interface Diagnostico {
  /** null: nenhuma corrente informada (ou todas zero). */
  carregamento: Carregamento | null;
  /** Fase-neutro; null: nenhuma tensão informada (ou todas zero). */
  tensao: AjusteTensao | null;
  /** Fase-fase; null: não medida. */
  tensaoFF: AjusteTensao | null;
}

function classificarNaFaixa(v: number, adequada: Faixa, precaria: Faixa): Classificacao {
  if (v < precaria[0] || v > precaria[1]) return 'CRÍTICA';
  if (v < adequada[0] || v > adequada[1]) return 'PRECÁRIA';
  return 'ADEQUADA';
}

/** Classificação da tensão `v` na classe: fase-neutro (padrão) ou fase-fase. */
export function classificar(classe: Classe, v: number, faseFase = false): Classificacao {
  const c = CLASSES[classe];
  return faseFase ? classificarNaFaixa(v, c.adequadaFF, c.precariaFF) : classificarNaFaixa(v, c.adequada, c.precaria);
}

/** Leituras do sistema da classe com valor (campo preenchido). */
function lidas<K extends string>(chaves: readonly K[], leituras: Record<K, Leitura>): { chave: K; valor: number }[] {
  return chaves.flatMap((chave) => {
    const valor = leituras[chave];
    return valor === null ? [] : [{ chave, valor }];
  });
}

function carregamento(m: Medicao): Carregamento | null {
  const leituras = lidas(fasesDe(m.classe), m.correntes);
  const valores = leituras.map((l) => l.valor);
  const maior = Math.max(...valores);
  if (!(maior > 0)) return null;
  const menor = Math.min(...valores);
  const nominal = correnteNominal(m.classe, m.kva);
  const percentual = (maior / nominal) * 100;
  const sobrecarga = percentual > 100;
  const sugerido = CLASSES[m.classe].kvas.map((kva) => ({ kva, nominal: correnteNominal(m.classe, kva) })).find((t) => t.nominal > maior);
  return {
    nominal,
    maior,
    percentual,
    maisCarregadas: leituras.filter((l) => l.valor === maior).map((l) => l.chave),
    menosCarregadas: leituras.filter((l) => l.valor === menor).map((l) => l.chave),
    equilibradas: leituras.length > 1 && maior === menor,
    neutro: m.neutro,
    repotencializar: sobrecarga ? (sugerido ?? null) : null,
    sobrecarga,
  };
}

function ajusteTensao(leituras: { chave: string; valor: number }[], adequada: Faixa, precaria: Faixa): AjusteTensao | null {
  // Sem leitura (ou 0 V, campo zerado) não entra: puxaria a média para baixo e mandaria elevar TAPs à toa.
  const validas = leituras.filter((l) => l.valor > 0);
  if (!validas.length) return null;
  const media = validas.reduce((s, l) => s + l.valor, 0) / validas.length;
  const [min, max] = adequada;
  let taps = 0;
  if (media < min) taps = Math.ceil(Math.log(min / media) / Math.log(FATOR_TAP));
  else if (media > max) taps = -Math.ceil(Math.log(media / max) / Math.log(FATOR_TAP));
  const sentido = Math.sign(taps);
  const simulacao = sentido === 0 ? [] : [1, 2, 3].map((n) => ({ taps: n * sentido, tensao: media * FATOR_TAP ** (n * sentido) }));
  return { media, fases: validas.map((l) => l.chave), classificacao: classificarNaFaixa(media, adequada, precaria), adequada, taps, simulacao };
}

export function diagnosticar(m: Medicao): Diagnostico {
  const c = CLASSES[m.classe];
  return {
    carregamento: carregamento(m),
    tensao: ajusteTensao(lidas(fasesDe(m.classe), m.tensoes), c.adequada, c.precaria),
    tensaoFF: ajusteTensao(lidas(paresDe(m.classe), m.tensoesFF), c.adequadaFF, c.precariaFF),
  };
}

// --- Texto ----------------------------------------------------------------

/** Número com vírgula e `casas` decimais (12,5). */
export function num(n: number, casas = 1): string {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: false });
}

/** kVA sem casas sobrando (112,5 / 75). */
export function kvaTexto(kva: number): string {
  return `${kva.toLocaleString('pt-BR', { maximumFractionDigits: 1, useGrouping: false })} kVA`;
}

export const fasesTexto = (fs: readonly Fase[]) => fs.map((f) => `FASE ${f}`).join(' / ');

export function redistribuicaoTexto(c: Carregamento): string {
  // Mais e menos carregada iguais sem equilíbrio: só uma fase foi medida, e não dá para comparar.
  if (!c.equilibradas && c.maisCarregadas[0] === c.menosCarregadas[0]) return 'Medir as outras fases';
  return c.equilibradas ? 'Fases equilibradas' : `${fasesTexto(c.maisCarregadas)} -> ${fasesTexto(c.menosCarregadas)}`;
}

/** Repotencialização em linhas (as mesmas do arquivo base). */
export function repotencializacaoLinhas(m: Medicao, c: Carregamento): string[] {
  if (!c.sobrecarga) return ['Transformador adequado.'];
  if (!c.repotencializar) return ['Corrente acima do maior transformador cadastrado.'];
  return [
    `Transformador Atual: ${kvaTexto(m.kva)}`,
    `Transformador Recomendado: ${kvaTexto(c.repotencializar.kva)}`,
    `Corrente Nominal: ${num(c.repotencializar.nominal)} A`,
  ];
}

export function recomendacaoTexto(t: AjusteTensao): string {
  if (t.taps > 0) return `ELEVAR ${t.taps} TAP(s)`;
  if (t.taps < 0) return `REDUZIR ${-t.taps} TAP(s)`;
  return 'Sem ajuste';
}

/** "+1 TAP = 125,3 V" (vazio sem ajuste). */
export function simulacaoLinhas(t: AjusteTensao): string[] {
  return t.simulacao.map((s) => `${s.taps > 0 ? '+' : ''}${s.taps} TAP = ${num(s.tensao)} V`);
}

/** Texto do "Diagnóstico consolidado" (para copiar e colar), na ordem do arquivo base; fase-fase no fim, se medida. */
export function textoDiagnostico(m: Medicao, d: Diagnostico): string {
  const linhas = ['DIAGNÓSTICO', `Classe: ${rotuloClasse(m.classe)}`, `Transformador: ${kvaTexto(m.kva)}`];
  if (d.carregamento) {
    linhas.push(`Carregamento: ${num(d.carregamento.percentual)}%`, `Redistribuição: ${redistribuicaoTexto(d.carregamento)}`, '', 'REPOTENCIALIZAÇÃO', ...repotencializacaoLinhas(m, d.carregamento));
  } else {
    linhas.push('Carregamento: correntes não informadas');
  }
  linhas.push('');
  if (d.tensao) {
    linhas.push(`Tensão Média: ${num(d.tensao.media)} V`, `Classificação: ${d.tensao.classificacao}`, `Recomendação: ${recomendacaoTexto(d.tensao)}`);
  } else {
    linhas.push('Tensão: não informada');
  }
  if (d.tensaoFF) {
    linhas.push('', `Tensão Média Fase-Fase: ${num(d.tensaoFF.media)} V`, `Classificação Fase-Fase: ${d.tensaoFF.classificacao}`, `Recomendação Fase-Fase: ${recomendacaoTexto(d.tensaoFF)}`);
  }
  return linhas.join('\n');
}

/**
 * "12,5", "12.5", "1.050,5" → número; vazio → null (não medido). O que não é medida ("12A", "-5") → NaN: a tela
 * avisa em vez de tratar como 0.
 */
export function lerNumero(texto: string): number | null {
  let t = texto.trim();
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); // vírgula decimal: os pontos são de milhar
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : Number.NaN;
}
