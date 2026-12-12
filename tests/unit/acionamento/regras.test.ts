import { describe, expect, it } from 'vitest';
import { acionamentoVazio, OUTRO } from '../../../modulos/acionamento/domain/formulario';
import { camposFaltando } from '../../../modulos/acionamento/domain/validacao';
import { linkWhatsApp, soDigitos } from '../../../modulos/acionamento/domain/whatsapp';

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

  it('opcionais (casos, confirmações, rede, fotos...) não bloqueiam o envio', () => {
    const a = { ...acionamentoVazio(), ocorrencia: '1', equipe: 'E1', endereco: 'Rua', acesso: { opcao: 'Área privada', outro: '' } };
    expect(camposFaltando(a)).toEqual([]);
  });
});

describe('linkWhatsApp', () => {
  it('sem número: o WhatsApp pergunta o contato; o texto vai codificado', () => {
    expect(linkWhatsApp('*Oi* & tchau\n➡️', '')).toBe('https://wa.me/?text=*Oi*%20%26%20tchau%0A%E2%9E%A1%EF%B8%8F');
  });

  it('com número: só os dígitos', () => {
    expect(soDigitos('+55 (69) 99999-0000')).toBe('5569999990000');
    expect(linkWhatsApp('x', '+55 (69) 99999-0000')).toBe('https://wa.me/5569999990000?text=x');
  });
});
