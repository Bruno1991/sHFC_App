import { CASOS, COMUNICACOES, naOrdem, PERGUNTAS, valorEscolha, type Acionamento } from './formulario';

/** Campo vazio aparece como travessão na mensagem. */
const ou = (x: string): string => x || '—';

/**
 * Texto que o Copiar leva, com a formatação do WhatsApp (negrito com *...*), idêntico ao do modelo original: mesma ordem, rótulos, marcadores
 * e quebras de linha. Textos digitados vão sem espaços nas pontas.
 */
export function montarMensagem(a: Acionamento): string {
  const t = (s: string) => ou(s.trim());
  let m = '*ACIONAMENTO DE MANUTENÇÃO*\n\n';
  m += `*Caso:* ${ou(naOrdem(CASOS, a.casos).join(', '))}\n\n`;
  m += '*Confirmações:*\n';
  PERGUNTAS.forEach((p, i) => {
    m += `${i + 1}. ${p}\n➡️ *${ou(a.confirmacoes[i] ?? '')}*\n`;
  });
  m += '\n';
  m += `*Número da Ocorrência:* ${t(a.ocorrencia)}\n`;
  m += `*Equipe:* ${t(a.equipe)}\n`;
  m += `*Endereço / como chegar:* ${t(a.endereco)}\n\n`;
  m += `● *Condição de ACESSO:* ${ou(valorEscolha(a.acesso))}\n`;
  m += `● *Meio de COMUNICAÇÃO:* ${ou(naOrdem(COMUNICACOES, a.comunicacao).join(', '))}\n`;
  m += `● *Tipo de REDE PRIMÁRIA (MT):* ${ou(valorEscolha(a.redePrimaria))}\n`;
  m += `● *BITOLA da rede primária:* ${ou(valorEscolha(a.bitola))}\n`;
  m += `● *Tipo de REDE SECUNDÁRIA:* ${ou(valorEscolha(a.redeSecundaria))}\n`;
  m += `● *O que foi identificado em campo:* ${t(a.identificado)}\n`;
  m += `● *O que é pra ser feito (SERVIÇO):* ${t(a.servico)}\n`;
  m += `● *Material necessário:* ${t(a.material)}`;
  return m;
}
