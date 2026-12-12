import { type Classe, CLASSES, type Fase, fasesDe, kvaTexto, lerNumero, type Medicao, type ParFF, paresDe, rotuloClasse } from './calculo';

/** O formulário do diagnóstico: cada medida guarda o texto como foi digitado ('' = não medido). Sem DOM. */
export interface Medicoes {
  classe: Classe;
  kva: number;
  correntes: Record<Fase, string>;
  neutro: string;
  tensoes: Record<Fase, string>;
  tensoesFF: Record<ParFF, string>;
}

export function medicoesVazias(classe: Classe = '127/220'): Medicoes {
  return { classe, kva: CLASSES[classe].kvas[0]!, correntes: { A: '', B: '', C: '' }, neutro: '', tensoes: { A: '', B: '', C: '' }, tensoesFF: { AB: '', BC: '', CA: '' } };
}

/** Um campo de medida visível na classe escolhida. */
export interface Campo {
  id: string;
  rotulo: string;
  grupo: 'corrente' | 'tensao' | 'tensaoFF';
  /** Valor nominal, mostrado apagado no campo: exemplo, nunca entra como medida. */
  exemplo: string;
  ler: (d: Medicoes) => string;
  gravar: (d: Medicoes, v: string) => void;
}

export function camposDe(classe: Classe): Campo[] {
  const c = CLASSES[classe];
  return [
    ...fasesDe(classe).map((f): Campo => ({ id: `trafo-i${f.toLowerCase()}`, rotulo: `Fase ${f} (A)`, grupo: 'corrente', exemplo: '', ler: (d) => d.correntes[f], gravar: (d, v) => (d.correntes[f] = v) })),
    { id: 'trafo-in', rotulo: 'Neutro (A)', grupo: 'corrente', exemplo: '', ler: (d) => d.neutro, gravar: (d, v) => (d.neutro = v) },
    ...fasesDe(classe).map((f): Campo => ({ id: `trafo-v${f.toLowerCase()}n`, rotulo: `Tensão ${f}N (V)`, grupo: 'tensao', exemplo: String(c.vFase), ler: (d) => d.tensoes[f], gravar: (d, v) => (d.tensoes[f] = v) })),
    ...paresDe(classe).map((p): Campo => ({ id: `trafo-v${p.toLowerCase()}`, rotulo: `Tensão ${p} (V)`, grupo: 'tensaoFF', exemplo: String(c.vLinha), ler: (d) => d.tensoesFF[p], gravar: (d, v) => (d.tensoesFF[p] = v) })),
  ];
}

/** Classe nova: a medida de fase que ela não tem é apagada, e o trafo volta a um que exista nela. */
export function trocarClasse(d: Medicoes, classe: Classe): Medicoes {
  const nova = medicoesVazias(classe);
  for (const c of camposDe(classe)) c.gravar(nova, c.ler(d));
  if (CLASSES[classe].kvas.includes(d.kva)) nova.kva = d.kva;
  return nova;
}

export const estaVazio = (d: Medicoes): boolean => camposDe(d.classe).every((c) => !c.ler(d).trim());

/** Campos com texto que não é número ("12A"). */
export const invalidos = (d: Medicoes): Campo[] => camposDe(d.classe).filter((c) => Number.isNaN(lerNumero(c.ler(d))));

/** Há o que diagnosticar: alguma corrente de fase ou tensão acima de zero (só o neutro não diz nada). */
export const temMedida = (d: Medicoes): boolean => camposDe(d.classe).some((c) => c.id !== 'trafo-in' && (lerNumero(c.ler(d)) ?? 0) > 0);

/** Números para o cálculo; o que não é número fica como "sem leitura" (a tela marca o campo e não deixa finalizar). */
export function medicao(d: Medicoes): Medicao {
  const n = (t: string) => {
    const x = lerNumero(t);
    return x === null || Number.isNaN(x) ? null : x;
  };
  const { correntes: i, tensoes: v, tensoesFF: ff } = d;
  return {
    classe: d.classe,
    kva: d.kva,
    correntes: { A: n(i.A), B: n(i.B), C: n(i.C) },
    neutro: n(d.neutro),
    tensoes: { A: n(v.A), B: n(v.B), C: n(v.C) },
    tensoesFF: { AB: n(ff.AB), BC: n(ff.BC), CA: n(ff.CA) },
  };
}

/** "75 kVA Trifásico 127/220 V". */
export const identificacao = (d: Medicoes): string => `${kvaTexto(d.kva)} ${rotuloClasse(d.classe)}`;
