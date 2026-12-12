import type { jsPDF } from 'jspdf';
import type { PdfRegistros } from '../../comum/app-registros';
import { type FotoPdf, type Linha, montarRelatorio } from '../../comum/pdf-base';
import { dataArquivo } from '../../comum/texto';
import {
  type AjusteTensao,
  correnteNominal,
  diagnosticar,
  fasesDe,
  fasesTexto,
  kvaTexto,
  type Leitura,
  num,
  paresDe,
  recomendacaoTexto,
  redistribuicaoTexto,
  repotencializacaoLinhas,
  rotuloClasse,
  simulacaoLinhas,
} from './calculo';
import { medicao, type Medicoes } from './medicoes';

/** PDF do diagnóstico: transformador, medições e as duas seções do resultado, na ordem da tela; depois as fotos. */

const item = (i: string, resposta: string): Linha => ({ item: i, resposta });
const leitura = (v: Leitura, unidade: string) => (v === null ? 'Não medido' : `${num(v)} ${unidade}`);

function linhasTensao(t: AjusteTensao, tipo: 'fase-neutro' | 'fase-fase'): Linha[] {
  return [
    item(`Tensão média ${tipo}`, `${num(t.media)} V (${t.fases.join(', ')})`),
    item(`Classificação ${tipo} (PRODIST)`, t.classificacao),
    item(`Faixa adequada ${tipo}`, `${t.adequada.join(' a ')} V`),
    item(`Recomendação ${tipo}`, recomendacaoTexto(t)),
    item(`Simulação ${tipo}`, simulacaoLinhas(t).join('\n') || 'Tensão dentro da faixa adequada'),
  ];
}

export function linhasDiagnostico(dados: Medicoes): Linha[] {
  const m = medicao(dados);
  const d = diagnosticar(m);
  const c = d.carregamento;
  return [
    { secao: 'TRANSFORMADOR' },
    item('Nível de tensão', rotuloClasse(m.classe)),
    item('Transformador', kvaTexto(m.kva)),
    item('Corrente nominal', `${num(correnteNominal(m.classe, m.kva))} A`),
    { secao: 'MEDIÇÕES' },
    ...fasesDe(m.classe).map((f) => item(`Corrente fase ${f}`, leitura(m.correntes[f], 'A'))),
    item('Corrente do neutro', leitura(m.neutro, 'A')),
    ...fasesDe(m.classe).map((f) => item(`Tensão ${f}N`, leitura(m.tensoes[f], 'V'))),
    ...paresDe(m.classe).map((p) => item(`Tensão ${p} (fase-fase)`, leitura(m.tensoesFF[p], 'V'))),
    { secao: 'SEÇÃO 1 - CARREGAMENTO' },
    ...(c
      ? [
          item('Carregamento (maior fase ÷ nominal)', `${num(c.percentual)}%${c.sobrecarga ? ' (SOBRECARGA)' : ''}`),
          item('Corrente crítica', `${num(c.maior)} A`),
          item('Mais carregada', fasesTexto(c.maisCarregadas)),
          item('Menos carregada', fasesTexto(c.menosCarregadas)),
          item('Redistribuição', redistribuicaoTexto(c)),
          item('Repotencialização', repotencializacaoLinhas(m, c).join('\n')),
        ]
      : [item('Carregamento', 'Correntes não informadas')]),
    { secao: 'SEÇÃO 2 - AJUSTE DE TAP' },
    ...(d.tensao ? linhasTensao(d.tensao, 'fase-neutro') : [item('Tensão fase-neutro', 'Não informada')]),
    ...(d.tensaoFF ? linhasTensao(d.tensaoFF, 'fase-fase') : []),
  ];
}

export function buildTrafoPdf(d: Medicoes, fotos: readonly FotoPdf[], geradoEm: Date): jsPDF {
  const titulo = 'DIAGNÓSTICO DE TRANSFORMADOR';
  return montarRelatorio({ titulo, linhas: linhasDiagnostico(d), rodape: `${titulo} · ${kvaTexto(d.kva)} · ${d.classe} V` }, fotos, geradoEm);
}

export const montar: PdfRegistros<Medicoes>['montar'] = (r, fotos) => ({
  blob: buildTrafoPdf(r.dados, fotos, new Date()).output('blob'),
  fileName: `Diagnostico_de_Transformador_${String(r.dados.kva).replace('.', ',')}kVA_${dataArquivo(r.finalizadoEm)}.pdf`,
});
