import { describe, expect, it } from 'vitest';
import { acionamentoVazio, OUTRO } from '../../../modulos/acionamento/domain/formulario';
import { camposFaltando } from '../../../modulos/acionamento/domain/validacao';

describe('camposFaltando', () => {
  it('formulário vazio: os quatro obrigatórios, na ordem da tela', () => {
    expect(camposFaltando(acionamentoVazio())).toEqual(['ocorrencia', 'equipe', 'endereco', 'acesso']);
  });

  it('só espaços não conta como preenchido', () => {
    const a = { ...acionamentoVazio(), ocorrencia: '  ', equipe: 'E1', endereco: 'Rua', acesso: { opcao: 'Fácil acesso', outro: '' } };
    expect(camposFaltando(a)).toEqual(['ocorrencia']);
  });

  it('acesso "Outro": falta o texto do campo Outro, não a escolha', () => {
    const base = { ...acionamentoVazio(), ocorrencia: '1', equipe: 'E1', endereco: 'Rua' };
    expect(camposFaltando({ ...base, acesso: { opcao: OUTRO, outro: ' ' } })).toEqual(['acesso_outro']);
    expect(camposFaltando({ ...base, acesso: { opcao: OUTRO, outro: 'Barco' } })).toEqual([]);
  });

  it('opcionais (casos, confirmações, rede, fotos...) não bloqueiam', () => {
    const a = { ...acionamentoVazio(), ocorrencia: '1', equipe: 'E1', endereco: 'Rua', acesso: { opcao: 'Área privada', outro: '' } };
    expect(camposFaltando(a)).toEqual([]);
  });
});
