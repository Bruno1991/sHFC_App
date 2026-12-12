import { describe, expect, it } from 'vitest';
import { acionamentoVazio, OUTRO, type Acionamento } from '../../../modulos/acionamento/domain/formulario';
import { montarMensagem } from '../../../modulos/acionamento/domain/mensagem';

/** Exatamente o texto que o modelo original (design/acionamento-manutencao-pagina.html) monta com o formulário vazio. */
const VAZIA = [
  '*ACIONAMENTO DE MANUTENÇÃO*',
  '',
  '*Caso:* —',
  '',
  '*Confirmações:*',
  '1. Tem condutor partido?',
  '➡️ *—*',
  '2. Tem vegetação sobre a rede?',
  '➡️ *—*',
  '3. Fazer inspeção em até 4 estruturas antes e depois do defeito?',
  '➡️ *—*',
  '4. Retirar os grampos de linha viva em casos de transformador queimado?',
  '➡️ *—*',
  '5. Inspecionar até o dispositivo de proteção seguinte em caso de condutor ou jumper partido?',
  '➡️ *—*',
  '',
  '*Número da Ocorrência:* —',
  '*Equipe:* —',
  '*Endereço / como chegar:* —',
  '',
  '● *Condição de ACESSO:* —',
  '● *Meio de COMUNICAÇÃO:* —',
  '● *Tipo de REDE PRIMÁRIA (MT):* —',
  '● *BITOLA da rede primária:* —',
  '● *Tipo de REDE SECUNDÁRIA:* —',
  '● *O que foi identificado em campo:* —',
  '● *O que é pra ser feito (SERVIÇO):* —',
  '● *Material necessário:* —',
].join('\n');

function preenchido(): Acionamento {
  return {
    ...acionamentoVazio('5569999999999'),
    // Marcados fora de ordem: a mensagem segue a ordem da tela.
    casos: ['Poste', 'Vegetação'],
    confirmacoes: ['Sim', 'Não', 'N/A', '', 'Sim'],
    ocorrencia: '  123456 ',
    equipe: 'RO-01',
    endereco: 'Rua A, 10\nPerto da escola',
    acesso: { opcao: OUTRO, outro: ' Só de barco ' },
    comunicacao: ['Sem sinal', 'Rádio'],
    redePrimaria: { opcao: 'Compacta (spacer)', outro: 'ignorado' },
    bitola: { opcao: OUTRO, outro: '25 mm²' },
    redeSecundaria: { opcao: 'Não possui', outro: '' },
    identificado: 'Galho sobre a fase B',
    servico: 'Poda',
    material: '',
  };
}

describe('montarMensagem', () => {
  it('formulário vazio: igual ao modelo original, com travessão em tudo', () => {
    expect(montarMensagem(acionamentoVazio())).toBe(VAZIA);
  });

  it('preenchido: valores na ordem da tela, "Outro" pelo texto digitado e sem espaços nas pontas', () => {
    const m = montarMensagem(preenchido());
    expect(m).toContain('*Caso:* Vegetação, Poste\n\n');
    expect(m).toContain('1. Tem condutor partido?\n➡️ *Sim*\n2. Tem vegetação sobre a rede?\n➡️ *Não*\n3.');
    expect(m).toContain('➡️ *N/A*\n4. Retirar os grampos de linha viva em casos de transformador queimado?\n➡️ *—*\n');
    expect(m).toContain('*Número da Ocorrência:* 123456\n*Equipe:* RO-01\n*Endereço / como chegar:* Rua A, 10\nPerto da escola\n\n');
    expect(m).toContain('● *Condição de ACESSO:* Só de barco\n');
    expect(m).toContain('● *Meio de COMUNICAÇÃO:* Rádio, Sem sinal\n');
    expect(m).toContain('● *Tipo de REDE PRIMÁRIA (MT):* Compacta (spacer)\n');
    expect(m).toContain('● *BITOLA da rede primária:* 25 mm²\n');
    expect(m).toContain('● *Tipo de REDE SECUNDÁRIA:* Não possui\n');
    expect(m.endsWith('● *O que é pra ser feito (SERVIÇO):* Poda\n● *Material necessário:* —')).toBe(true);
  });

  it('"Outro" escolhido sem texto aparece como travessão', () => {
    const m = montarMensagem({ ...acionamentoVazio(), redeSecundaria: { opcao: OUTRO, outro: '   ' } });
    expect(m).toContain('● *Tipo de REDE SECUNDÁRIA:* —\n');
  });

  it('o número do WhatsApp não entra na mensagem', () => {
    expect(montarMensagem(preenchido())).not.toContain('5569999999999');
  });
});
