import { jsPDF } from 'jspdf';
import { autoTable, type CellHookData, type RowInput, type UserOptions } from 'jspdf-autotable';
import logoPng from './assets/energisa-pdf.png?inline';
import { dataHoraBR } from './texto';

/**
 * PDF dos módulos de um formulário só: A4 retrato, preto e branco. Folha 1: cabeçalho com o logo, "Gerado em" e a
 * tabela ITEM | RESPOSTA; depois, uma folha por foto. Toda folha leva a identificação e "FOLHA n/N" embaixo (folha
 * solta continua identificável). As medidas foram tiradas do modelo do Acionamento de Manutenção. O logo da Energisa
 * só aparece aqui e no PDF da Folha de Produção, nunca nas telas.
 */

/** Foto já reduzida pelo app (imagem.ts): o JPEG e o tamanho em pixels, para manter a proporção na folha. */
export interface FotoPdf {
  jpeg: Uint8Array;
  largura: number;
  altura: number;
}

type RGB = [number, number, number];
const BLACK: RGB = [0, 0, 0];
/** Cinza claro do cabeçalho da tabela e da linha de seção, como no modelo. */
const CINZA: RGB = [235, 235, 235];
const PAGINA = { largura: 210, altura: 297 };
/** Embaixo sobra espaço para o rodapé: a tabela que passar da folha continua na seguinte sem cobri-lo. */
const MARGIN = { top: 12, left: 12, right: 12, bottom: 14 };
const LARGURA_UTIL = PAGINA.largura - MARGIN.left - MARGIN.right;
const FONT = 'helvetica';

const BASE: UserOptions['styles'] = {
  font: FONT,
  fontSize: 9,
  textColor: BLACK,
  lineColor: BLACK,
  lineWidth: 0.3,
  cellPadding: 1.6,
  valign: 'middle',
  // Nada é cortado: o PDF é o registro do acionamento, então texto longo quebra linha.
  overflow: 'linebreak',
};

function finalY(doc: jsPDF): number {
  return (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
}

function block(doc: jsPDF, options: UserOptions, startY: number): void {
  autoTable(doc, { startY, margin: MARGIN, theme: 'grid', styles: BASE, tableWidth: LARGURA_UTIL, ...options });
}

function pen(doc: jsPDF, size: number, bold = true): void {
  doc.setFont(FONT, bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  doc.setTextColor(...BLACK);
}

/** Logo à esquerda (ocupando as duas linhas) + DEPARTAMENTO DE OPERAÇÃO / `nome`. */
function titulo(doc: jsPDF, nome: string): void {
  const title = { fontStyle: 'bold' as const, fontSize: 10, halign: 'center' as const, minCellHeight: 8 };
  const logo = doc.getImageProperties(logoPng);
  const ratio = logo.width / logo.height;
  block(
    doc,
    {
      columnStyles: { 0: { cellWidth: 52 }, 1: { cellWidth: LARGURA_UTIL - 52 } },
      body: [
        [{ content: '', rowSpan: 2 }, { content: 'DEPARTAMENTO DE OPERAÇÃO', styles: title }],
        [{ content: nome, styles: title }],
      ],
      didDrawCell: ({ cell, column, row, section }: CellHookData) => {
        if (section !== 'body' || column.index !== 0 || row.index !== 0) return;
        const w = Math.min((cell.height - 2) * ratio, cell.width - 6);
        const h = w / ratio;
        doc.addImage(logoPng, 'PNG', cell.x + (cell.width - w) / 2, cell.y + (cell.height - h) / 2, w, h);
      },
    },
    MARGIN.top,
  );
}

/** "Gerado em dd/mm/aaaa hh:mm · N foto(s) no fim", logo abaixo do cabeçalho; devolve onde a tabela começa. */
function gerado(doc: jsPDF, geradoEm: Date, fotos: number): number {
  const y = finalY(doc) + 5;
  pen(doc, 8, false);
  doc.text(`Gerado em ${dataHoraBR(geradoEm)}${fotos ? ` · ${fotos} foto(s) no fim` : ''}`, MARGIN.left, y);
  return y + 3;
}

/** Linha da tabela; `secao` ocupa as duas colunas, em cinza. */
export type Linha = { item: string; resposta: string } | { secao: string };

function tabela(doc: jsPDF, linhas: readonly Linha[], startY: number): void {
  const cabecalho = { fontStyle: 'bold' as const, fillColor: CINZA };
  const body: RowInput[] = linhas.map((l) =>
    'secao' in l
      ? [{ content: l.secao, colSpan: 2, styles: cabecalho }]
      : [{ content: l.item, styles: { fontStyle: 'bold' } }, l.resposta],
  );
  block(
    doc,
    {
      head: [['ITEM', 'RESPOSTA']],
      headStyles: { ...cabecalho, textColor: BLACK, lineColor: BLACK, lineWidth: 0.3 },
      columnStyles: { 0: { cellWidth: 82 }, 1: { cellWidth: LARGURA_UTIL - 82 } },
      body,
    },
    startY,
  );
}

/** Altura da faixa de "FOTO n" dentro da moldura, embaixo da foto. */
const FAIXA_LEGENDA = 16;

/** Uma folha por foto: moldura, a foto inteira (proporção mantida, centralizada) e "FOTO n" embaixo. */
function folhaDeFoto(doc: jsPDF, foto: FotoPdf, n: number): void {
  doc.addPage();
  const moldura = { x: MARGIN.left, y: MARGIN.top, w: LARGURA_UTIL, h: PAGINA.altura - MARGIN.top - 18 };
  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.3);
  doc.rect(moldura.x, moldura.y, moldura.w, moldura.h);
  const area = { x: moldura.x + 2, y: moldura.y + 8, w: moldura.w - 4, h: moldura.h - 8 - FAIXA_LEGENDA };
  const escala = Math.min(area.w / Math.max(1, foto.largura), area.h / Math.max(1, foto.altura));
  const w = foto.largura * escala;
  const h = foto.altura * escala;
  doc.addImage(foto.jpeg, 'JPEG', area.x + (area.w - w) / 2, area.y + (area.h - h) / 2, w, h);
  pen(doc, 9);
  doc.text(`FOTO ${n}`, moldura.x + 2, moldura.y + moldura.h - 4.2);
}

/** Embaixo de toda folha: a identificação à esquerda e "FOLHA n/N" à direita. */
function rodapePaginas(doc: jsPDF, texto: string): void {
  const total = doc.getNumberOfPages();
  const y = PAGINA.altura - 7;
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    pen(doc, 8, false);
    doc.text(texto, MARGIN.left, y);
    doc.text(`FOLHA ${p}/${total}`, PAGINA.largura - MARGIN.right, y, { align: 'right' });
  }
}

export interface Relatorio {
  /** Segunda linha do cabeçalho, em maiúsculas. */
  titulo: string;
  linhas: readonly Linha[];
  rodape: string;
}

/** A folha das respostas e uma folha por foto, na ordem em que foram anexadas. */
export function montarRelatorio(r: Relatorio, fotos: readonly FotoPdf[], geradoEm: Date): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  titulo(doc, r.titulo);
  tabela(doc, r.linhas, gerado(doc, geradoEm, fotos.length));
  fotos.forEach((f, i) => folhaDeFoto(doc, f, i + 1));
  rodapePaginas(doc, r.rodape);
  return doc;
}
