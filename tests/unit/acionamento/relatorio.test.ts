import type { Linha } from '../../../comum/pdf-base';
import { describe, expect, it } from 'vitest';
import { acionamentoVazio, OUTRO, type Acionamento } from '../../../modulos/acionamento/domain/formulario';
import { linhasRelatorio, nomeArquivoPdf, rodapeRelatorio } from '../../../modulos/acionamento/domain/relatorio';

/** O exemplo do modelo (design/exemplo_Acionamento_de_Manutencao_dd-mm-aaaa.pdf), com "Outro" no acesso e na bitola. */
function exemplo(): Acionamento {
  return {
    ...acionamentoVazio('5569999999999'),
    casos: ['Transformador'],
    confirmacoes: ['Não', 'Não', 'Sim', 'Sim', 'Sim'],
    ocorrencia: ' 1200008 ',
    equipe: 'ro-pvh-07',
    acesso: { opcao: OUTRO, outro: 'facil acesso area privada' },
    comunicacao: ['WhatsApp', 'Rádio'],
    redePrimaria: { opcao: 'Convencional (nua)', outro: '' },
    bitola: { opcao: OUTRO, outro: 'caz' },
    redeSecundaria: { opcao: 'Multiplexada', outro: '' },
    identificado: 'Trafo queimado por sobrecarga',
    servico: 'troca de equipamento',
    material: 'Transformador 15kva e para raio',
  };
}

const texto = (l: Linha): string => ('secao' in l ? l.secao : `${l.item} = ${l.resposta}`);

describe('linhas do PDF', () => {
  it('são os 22 itens do modelo, com os rótulos e a numeração exatos e as respostas em maiúsculas', () => {
    expect(linhasRelatorio(exemplo()).map(texto)).toEqual([
      '1 - Número da Ocorrência = 1200008',
      '2 - Equipe = RO-PVH-07',
      '3 - Endereço/UTM = —',
      '4 - #Caso transformador = SIM',
      '5 - #Caso vegetação = NÃO',
      '6 - #Caso Condutor = NÃO',
      '7 - #Caso Isolador = NÃO',
      '8 - #Caso poste = NÃO',
      '9 - Em todos os casos confirmar.',
      '10 - Tem condutor partido = NÃO',
      '11 - Tem vegetação sobre a rede = NÃO',
      '12 - Fazer inspeção em até 4 estruturas antes e depois do defeito = SIM',
      '13 - Retirar os grampos de linha viva em casos de transformador queimado = SIM',
      '14 - Inspecionar até o dispositivo de proteção seguinte em caso de condutor ou jumper partido = SIM',
      '15 - Condição de ACESSO ao local do serviço (fácil acesso; Área privada) = FACIL ACESSO AREA PRIVADA',
      '16 - Meio de COMUNICAÇÃO disponível no local do serviço = RÁDIO, WHATSAPP',
      '17 - Tipo de REDE PRIMÁRIA = CONVENCIONAL (NUA)',
      '18 - BITOLA da rede Primária identificada pela equipe no local = CAZ',
      '19 - Tipo de REDE SECUNDÁRIA = MULTIPLEXADA',
      '20 - O que foi identificado em campo = TRAFO QUEIMADO POR SOBRECARGA',
      '21 - O que é pra ser feito = TROCA DE EQUIPAMENTO',
      '22 - Material necessário para executar o serviço = TRANSFORMADOR 15KVA E PARA RAIO',
    ]);
  });

  it('formulário vazio: casos NÃO e o resto com travessão; "Outro" sem texto também é travessão', () => {
    const linhas = linhasRelatorio({ ...acionamentoVazio(), acesso: { opcao: OUTRO, outro: '   ' } });
    const respostas = linhas.flatMap((l) => ('secao' in l ? [] : [l.resposta]));
    expect(respostas).toHaveLength(21);
    expect(respostas.slice(3, 8)).toEqual(['NÃO', 'NÃO', 'NÃO', 'NÃO', 'NÃO']);
    expect([...respostas.slice(0, 3), ...respostas.slice(8)].every((r) => r === '—')).toBe(true);
  });

  it('o texto do "Outro" fica guardado, mas só vale com a opção "Outro" escolhida', () => {
    const a = { ...exemplo(), acesso: { opcao: 'Área privada', outro: 'texto antigo' } };
    expect(linhasRelatorio(a).map(texto)[14]).toMatch(/= ÁREA PRIVADA$/);
  });
});

describe('nome do arquivo e rodapé', () => {
  it('nome do modelo com a data local da finalização', () => {
    expect(nomeArquivoPdf(new Date(2026, 11, 11, 23, 50).toISOString())).toBe('Acionamento_de_Manutencao_11-12-2026.pdf');
    expect(nomeArquivoPdf(new Date(2026, 0, 5, 0, 10).toISOString())).toBe('Acionamento_de_Manutencao_05-01-2026.pdf');
  });

  it('data ilegível não quebra o nome', () => {
    expect(nomeArquivoPdf('')).toBe('Acionamento_de_Manutencao_sem-data.pdf');
  });

  it('rodapé com a ocorrência em maiúsculas, ou S/N', () => {
    expect(rodapeRelatorio(exemplo())).toBe('ACIONAMENTO DE MANUTENÇÃO · OCORRÊNCIA 1200008');
    expect(rodapeRelatorio({ ...exemplo(), ocorrencia: ' ab12 ' })).toBe('ACIONAMENTO DE MANUTENÇÃO · OCORRÊNCIA AB12');
    expect(rodapeRelatorio(acionamentoVazio())).toBe('ACIONAMENTO DE MANUTENÇÃO · OCORRÊNCIA S/N');
  });
});
