import { describe, expect, it } from 'vitest';
import { type Medicoes, medicoesVazias } from '../../../modulos/trafo/medicoes';
import { buildTrafoPdf, montar } from '../../../modulos/trafo/pdf';

const quando = new Date(2026, 11, 12, 9, 30);
const JPEG_1PX = Uint8Array.from(
  atob(
    '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  ),
  (c) => c.charCodeAt(0),
);

const latin1 = (t: string) => Buffer.from(t, 'latin1').toString('latin1');

describe('PDF do Diagnóstico de Transformador', () => {
  const m: Medicoes = { ...medicoesVazias('127/220'), kva: 30, correntes: { A: '85', B: '60', C: '40' }, neutro: '12', tensoes: { A: '112', B: '113', C: '114' }, tensoesFF: { AB: '195', BC: '', CA: '' } };

  it('dados, medições e as duas seções; uma foto por folha', () => {
    const doc = buildTrafoPdf(m, [{ jpeg: JPEG_1PX, largura: 4, altura: 3 }], quando);
    const out = doc.output();
    for (const t of ['DIAGNÓSTICO DE TRANSFORMADOR', 'Trifásico 127/220 V', '108,0% \\(SOBRECARGA\\)', '45 kVA', 'ELEVAR', 'Classificação fase-fase', 'Não medido', 'FOTO 1']) expect(out, t).toContain(latin1(t));
  });

  it('sem as tensões: diz o que faltou em vez de calcular', () => {
    const out = buildTrafoPdf({ ...m, tensoes: { A: '', B: '', C: '' }, tensoesFF: { AB: '', BC: '', CA: '' } }, [], quando).output();
    expect(out).toContain(latin1('Não informada'));
    expect(out).not.toMatch(/NaN|Infinity|ELEVAR/);
  });

  it('nome do arquivo com o trafo e a data da finalização', () => {
    const r = { id: 'a', dados: { ...m, kva: 112.5 }, finalizadoEm: new Date(2026, 11, 12, 9).toISOString(), baixadaEm: '', fotos: 0 };
    expect(montar(r, []).fileName).toBe('Diagnostico_de_Transformador_112,5kVA_12-12-2026.pdf');
  });
});
