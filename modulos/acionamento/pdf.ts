import type { jsPDF } from 'jspdf';
import type { PdfRegistros } from '../../comum/app-registros';
import { type FotoPdf, montarRelatorio } from '../../comum/pdf-base';
import type { Acionamento } from './domain/formulario';
import { linhasRelatorio, nomeArquivoPdf, rodapeRelatorio } from './domain/relatorio';

/** PDF do Acionamento de Manutenção, idêntico ao modelo em papel. */
export function buildAcionamentoPdf(a: Acionamento, fotos: readonly FotoPdf[], geradoEm: Date): jsPDF {
  return montarRelatorio({ titulo: 'ACIONAMENTO DE MANUTENÇÃO', linhas: linhasRelatorio(a), rodape: rodapeRelatorio(a) }, fotos, geradoEm);
}

export const montar: PdfRegistros<Acionamento>['montar'] = (r, fotos) => ({
  blob: buildAcionamentoPdf(r.dados, fotos, new Date()).output('blob'),
  fileName: nomeArquivoPdf(r.finalizadoEm),
});
