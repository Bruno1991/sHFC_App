import sharp from 'sharp';
import type { FotoPdf } from '../../../comum/pdf-base';
import { describe, expect, it } from 'vitest';
import { acionamentoVazio, type Acionamento } from '../../../modulos/acionamento/domain/formulario';
import { buildAcionamentoPdf } from '../../../modulos/acionamento/pdf';

const GERADO = new Date(2026, 11, 11, 11, 31);

const dados: Acionamento = {
  ...acionamentoVazio(),
  casos: ['Transformador'],
  confirmacoes: ['Não', 'Não', 'Sim', 'Sim', 'Sim'],
  ocorrencia: '1200008',
  equipe: 'RO-PVH-07',
  identificado: 'Trafo queimado por sobrecarga',
};

/** JPEG de verdade (cor sólida), como os que o app guarda depois de reduzir a foto. */
async function foto(largura: number, altura: number): Promise<FotoPdf> {
  const jpeg = await sharp({ create: { width: largura, height: altura, channels: 3, background: '#5a5a5a' } }).jpeg().toBuffer();
  return { jpeg: new Uint8Array(jpeg), largura, altura };
}

/** jsPDF grava o texto sem compressão e com acentos em latin-1: dá para procurar strings direto no arquivo. */
function pdfText(doc: ReturnType<typeof buildAcionamentoPdf>): string {
  return doc.output();
}

/** Emenda linhas de texto consecutivas: textos longos que quebram linha na célula. */
function flat(text: string): string {
  return text.replace(/\) Tj\n[^(]*\(/g, ' ');
}

/** Como o texto aparece no arquivo (latin-1). */
const latin1 = (s: string): string => Buffer.from(s, 'latin1').toString('latin1');

describe('PDF do Acionamento de Manutenção', () => {
  it('folha única sem fotos: cabeçalho, "Gerado em", os 22 itens e o rodapé', () => {
    const doc = buildAcionamentoPdf(dados, [], GERADO);
    expect(doc.getNumberOfPages()).toBe(1);
    const { width, height } = doc.internal.pageSize;
    expect([Math.round(width), Math.round(height)]).toEqual([210, 297]); // A4 retrato
    const text = pdfText(doc);
    for (const s of [
      'DEPARTAMENTO DE OPERAÇÃO',
      'ACIONAMENTO DE MANUTENÇÃO',
      '(Gerado em 11/12/2026 11:31)',
      '(ITEM)',
      '(RESPOSTA)',
      '(1 - Número da Ocorrência)',
      '(1200008)',
      '(4 - #Caso transformador)',
      '(9 - Em todos os casos confirmar.)',
      '(22 - Material necessário para executar o serviço)',
      '(TRAFO QUEIMADO POR SOBRECARGA)',
      '(ACIONAMENTO DE MANUTENÇÃO · OCORRÊNCIA 1200008)',
      '(FOLHA 1/1)',
    ]) {
      expect(text, s).toContain(latin1(s));
    }
    expect(text).not.toContain('no fim)'); // sem fotos, só "Gerado em ..."
  });

  it('com fotos: uma folha por foto, "FOTO n" e "FOLHA n/N" em todas', async () => {
    const doc = buildAcionamentoPdf(dados, [await foto(1200, 1600), await foto(1600, 900)], GERADO);
    expect(doc.getNumberOfPages()).toBe(3);
    const text = pdfText(doc);
    // Parênteses do texto vão escapados no PDF: "foto\\(s\\)".
    expect(text).toContain(latin1('(Gerado em 11/12/2026 11:31 · 2 foto\\(s\\) no fim)'));
    for (const s of ['(FOTO 1)', '(FOTO 2)', '(FOLHA 1/3)', '(FOLHA 2/3)', '(FOLHA 3/3)']) expect(text).toContain(s);
    expect(text.match(/\/Subtype \/Image/g)?.length).toBeGreaterThanOrEqual(3); // logo + 2 fotos
  });

  it('texto longo quebra linha na célula, sem sumir nem cortar', () => {
    const longo = 'Poste com trinca na base, cruzeta podre, isolador quebrado e vegetação encostando na rede de média tensão '.repeat(3).trim();
    const text = flat(pdfText(buildAcionamentoPdf({ ...dados, material: longo }, [], GERADO)));
    expect(text).toContain(latin1(longo.toLocaleUpperCase('pt-BR')));
  });
});
