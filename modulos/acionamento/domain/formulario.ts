/**
 * O formulário de Acionamento de Manutenção, na ordem e com os textos do modelo original
 * (design/acionamento-manutencao-pagina.html). Regras puras: sem DOM e sem armazenamento.
 */

export const CASOS = ['Vegetação', 'Condutor', 'Isolador', 'Poste', 'Transformador'] as const;

/** "Em todos os casos confirmar": respondidas com Sim, Não ou N/A. */
export const PERGUNTAS = [
  'Tem condutor partido?',
  'Tem vegetação sobre a rede?',
  'Fazer inspeção em até 4 estruturas antes e depois do defeito?',
  'Retirar os grampos de linha viva em casos de transformador queimado?',
  'Inspecionar até o dispositivo de proteção seguinte em caso de condutor ou jumper partido?',
] as const;

export const RESPOSTAS = ['Sim', 'Não', 'N/A'] as const;
export type Resposta = (typeof RESPOSTAS)[number];

export const ACESSOS = ['Fácil acesso', 'Área privada', 'Difícil acesso'] as const;
export const COMUNICACOES = ['Rádio', 'Telefone', 'WhatsApp', 'Sem sinal'] as const;
export const REDES_PRIMARIAS = ['Convencional (nua)', 'Compacta (spacer)', 'Isolada / multiplexada', 'Subterrânea'] as const;
export const BITOLAS = [
  '4 AWG',
  '2 AWG',
  '1/0 AWG',
  '2/0 AWG',
  '4/0 AWG',
  '336,4 MCM',
  '35 mm²',
  '50 mm²',
  '70 mm²',
  '95 mm²',
  '120 mm²',
  '185 mm²',
] as const;
export const REDES_SECUNDARIAS = ['Convencional (nua)', 'Multiplexada', 'Subterrânea', 'Não possui'] as const;

/** Opção "Outro"/"Outra (digitar)": o valor que vale é o texto digitado no campo que aparece embaixo. */
export const OUTRO = '__outro';

/** Escolha única com a opção "Outro": `opcao` é '' (nada escolhido), uma das opções ou OUTRO. */
export interface Escolha {
  opcao: string;
  /** Texto do campo "Outro"; fica guardado mesmo com outra opção escolhida (como no modelo original). */
  outro: string;
}

/** Tudo o que o eletricista preenche (as fotos ficam à parte, em comum/fotos.ts). */
export interface Acionamento {
  /** Tipos de caso marcados (vários). */
  casos: string[];
  /** Resposta de cada pergunta de PERGUNTAS, na mesma posição ('' = sem resposta). */
  confirmacoes: (Resposta | '')[];
  ocorrencia: string;
  equipe: string;
  endereco: string;
  acesso: Escolha;
  comunicacao: string[];
  redePrimaria: Escolha;
  bitola: Escolha;
  redeSecundaria: Escolha;
  identificado: string;
  servico: string;
  material: string;
  /** Número do WhatsApp de destino; sobrevive ao "Limpar". */
  fone: string;
}

const escolhaVazia = (): Escolha => ({ opcao: '', outro: '' });

export function acionamentoVazio(fone = ''): Acionamento {
  return {
    casos: [],
    confirmacoes: PERGUNTAS.map(() => ''),
    ocorrencia: '',
    equipe: '',
    endereco: '',
    acesso: escolhaVazia(),
    comunicacao: [],
    redePrimaria: escolhaVazia(),
    bitola: escolhaVazia(),
    redeSecundaria: escolhaVazia(),
    identificado: '',
    servico: '',
    material: '',
    fone,
  };
}

/** Valor que vai para a mensagem: a opção, ou o texto digitado quando é "Outro". */
export function valorEscolha(e: Escolha): string {
  return e.opcao === OUTRO ? e.outro.trim() : e.opcao;
}

/** Marcados na ordem da lista (não na ordem do toque), como na tela. */
export function naOrdem(lista: readonly string[], marcados: readonly string[]): string[] {
  return lista.filter((v) => marcados.includes(v));
}

/** Nada preenchido além do número do WhatsApp (que sobrevive ao "Limpar"). */
export function estaVazio(a: Acionamento): boolean {
  return JSON.stringify(a) === JSON.stringify(acionamentoVazio(a.fone));
}
