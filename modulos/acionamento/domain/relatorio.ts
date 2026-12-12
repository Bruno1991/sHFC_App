import type { Linha } from '../../../comum/pdf-base';
import { dataArquivo } from '../../../comum/texto';
import { ocorrenciaLabel } from './format';
import { CASOS, COMUNICACOES, naOrdem, PERGUNTAS, valorEscolha, type Acionamento, type Resposta } from './formulario';

/**
 * Linhas do PDF do Acionamento de Manutenção, na ordem e com os rótulos exatos do modelo
 * (design/exemplo_Acionamento_de_Manutencao_dd-mm-aaaa.pdf). Regras puras: sem DOM e sem armazenamento.
 */

/** Vazio aparece como travessão, como na mensagem do WhatsApp. */
const VAZIO = '—';

/** Resposta no PDF: em maiúsculas (como no modelo), sem espaços nas pontas; vazia vira travessão. */
const resposta = (s: string): string => s.trim().toLocaleUpperCase('pt-BR') || VAZIO;

/** Rótulo de cada tipo de caso no modelo (a grafia do modelo, que não é a da tela), na ordem do PDF. */
const CASOS_PDF: readonly [(typeof CASOS)[number], string][] = [
  ['Transformador', '#Caso transformador'],
  ['Vegetação', '#Caso vegetação'],
  ['Condutor', '#Caso Condutor'],
  ['Isolador', '#Caso Isolador'],
  ['Poste', '#Caso poste'],
];

const CONFIRMACAO: Record<Resposta, string> = { Sim: 'SIM', Não: 'NÃO', 'N/A': 'N/A' };

export function linhasRelatorio(a: Acionamento): Linha[] {
  // Numeração contínua "n - Rótulo", inclusive na linha de seção (o modelo numera as 22 linhas).
  let n = 0;
  const numerado = (rotulo: string) => `${++n} - ${rotulo}`;
  const item = (rotulo: string, valor: string): Linha => ({ item: numerado(rotulo), resposta: valor });

  return [
    item('Número da Ocorrência', resposta(a.ocorrencia)),
    item('Equipe', resposta(a.equipe)),
    item('Endereço/UTM', resposta(a.endereco)),
    ...CASOS_PDF.map(([caso, rotulo]) => item(rotulo, a.casos.includes(caso) ? 'SIM' : 'NÃO')),
    { secao: numerado('Em todos os casos confirmar.') },
    ...PERGUNTAS.map((p, i) => {
      const r = a.confirmacoes[i];
      return item(p.replace(/\?$/, ''), r ? CONFIRMACAO[r] : VAZIO);
    }),
    item('Condição de ACESSO ao local do serviço (fácil acesso; Área privada)', resposta(valorEscolha(a.acesso))),
    item('Meio de COMUNICAÇÃO disponível no local do serviço', resposta(naOrdem(COMUNICACOES, a.comunicacao).join(', '))),
    item('Tipo de REDE PRIMÁRIA', resposta(valorEscolha(a.redePrimaria))),
    item('BITOLA da rede Primária identificada pela equipe no local', resposta(valorEscolha(a.bitola))),
    item('Tipo de REDE SECUNDÁRIA', resposta(valorEscolha(a.redeSecundaria))),
    item('O que foi identificado em campo', resposta(a.identificado)),
    item('O que é pra ser feito', resposta(a.servico)),
    item('Material necessário para executar o serviço', resposta(a.material)),
  ];
}

/** Nome do PDF como o do modelo: `Acionamento_de_Manutencao_dd-mm-aaaa.pdf`, com a data (local) da finalização. */
export function nomeArquivoPdf(finalizadoEm: string): string {
  return `Acionamento_de_Manutencao_${dataArquivo(finalizadoEm)}.pdf`;
}

/** Rodapé de toda folha: identifica a folha solta pela ocorrência (sem número: S/N). */
export function rodapeRelatorio(a: Acionamento): string {
  return `ACIONAMENTO DE MANUTENÇÃO · OCORRÊNCIA ${ocorrenciaLabel(a.ocorrencia).toLocaleUpperCase('pt-BR')}`;
}
