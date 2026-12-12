import { expect, test, type Page } from '@playwright/test';
import { ponte } from '../ponte';
import sharp from 'sharp';

/** Finalizar → histórico (botão do topo) → Baixar/Abrir/Compartilhar PDF, Editar e Excluir, como as folhas do Ferracine Prod. */

const JPG = await sharp({ create: { width: 1200, height: 1600, channels: 3, background: '#3a6a8a' } }).jpeg().toBuffer();

async function obrigatorios(page: Page, ocorrencia: string): Promise<void> {
  await page.locator('#ocorrencia').fill(ocorrencia);
  await page.locator('#equipe').fill('RO-PVH-07');
  await page.locator('#endereco').fill('Linha 45, km 3');
  await page.locator('label').filter({ has: page.locator('input[name="acesso"][value="Fácil acesso"]') }).click();
}

const janela = (page: Page) => page.getByRole('dialog');
const registros = (page: Page) => janela(page).getByTestId('registro');

test('Finalizar: confere os obrigatórios, guarda no histórico e o formulário volta em branco (com o número)', async ({ page }) => {
  await page.goto('/m/acionamento/index.html');
  await page.locator('#btn-finalizar').click();
  await expect(page.locator('.balao')).toHaveText('Preencha os campos obrigatórios (*)');
  await expect(janela(page)).toHaveCount(0);

  await obrigatorios(page, '1200008');
  await page.locator('#fone').fill('5569999990000');
  await page.locator('#fotoGaleria').setInputFiles([{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: JPG }]);
  await expect(page.locator('#fotoInfo')).toHaveText('1 foto(s) anexada(s).');
  await page.locator('#btn-finalizar').click();

  await expect(janela(page)).toContainText('Acionamento finalizado');
  await expect(registros(page)).toHaveCount(1);
  await expect(registros(page)).toContainText('Ocorrência 1200008');
  await expect(registros(page)).toContainText('1 foto');
  await expect(registros(page)).toContainText('PDF não baixado');

  const download = page.waitForEvent('download');
  await registros(page).getByRole('button', { name: 'Baixar PDF' }).click();
  const pdf = await download;
  expect(pdf.suggestedFilename()).toMatch(/^Acionamento_de_Manutencao_\d{2}-\d{2}-\d{4}\.pdf$/);
  await expect(registros(page)).not.toContainText('PDF não baixado');

  await page.getByRole('button', { name: 'Fechar' }).last().click();
  await expect(page.locator('#ocorrencia')).toHaveValue('');
  await expect(page.locator('#fone')).toHaveValue('5569999990000');
  await expect(page.locator('#fotoInfo')).toHaveText('Nenhuma foto anexada.');

  // Continua depois de fechar e abrir o app.
  await page.reload();
  await page.getByRole('button', { name: 'Últimos acionamentos' }).click();
  await expect(registros(page)).toHaveCount(1);
  await expect(registros(page)).not.toContainText('PDF não baixado');
});

test('Editar: volta ao formulário com as fotos; Limpar descarta a correção e Finalizar substitui o original', async ({ page }) => {
  await page.goto('/m/acionamento/index.html');
  await obrigatorios(page, '111');
  await page.locator('#fotoGaleria').setInputFiles([{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: JPG }]);
  await expect(page.locator('#fotoInfo')).toHaveText('1 foto(s) anexada(s).');
  await page.locator('#btn-finalizar').click();
  await page.getByRole('button', { name: 'Fechar' }).last().click();

  // Com o formulário preenchido, Editar fica desativado.
  await page.locator('#equipe').fill('rascunho');
  await page.getByRole('button', { name: 'Últimos acionamentos' }).click();
  await expect(registros(page).getByRole('button', { name: 'Editar' })).toBeDisabled();
  await page.getByRole('button', { name: 'Fechar' }).last().click();
  await page.locator('#equipe').fill('');

  await page.getByRole('button', { name: 'Últimos acionamentos' }).click();
  await registros(page).getByRole('button', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Editar acionamento' }).click();
  await expect(page.locator('#ocorrencia')).toHaveValue('111');
  await expect(page.locator('#fotoInfo')).toHaveText('1 foto(s) anexada(s).');
  await expect(page.getByTestId('corrigindo')).toBeVisible();

  // Limpar durante a correção: o original volta ao histórico como estava.
  await page.locator('#ocorrencia').fill('999');
  await page.locator('#btnLimpar').click();
  await page.getByRole('button', { name: 'Descartar correção' }).click();
  await expect(page.locator('#ocorrencia')).toHaveValue('');
  await page.getByRole('button', { name: 'Últimos acionamentos' }).click();
  await expect(registros(page)).toHaveCount(1);
  await expect(registros(page)).toContainText('Ocorrência 111');

  // Editar de novo e finalizar: o corrigido fica no lugar do original, com a foto.
  await registros(page).getByRole('button', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Editar acionamento' }).click();
  await page.locator('#ocorrencia').fill('222');
  await page.locator('#btn-finalizar').click();
  await expect(registros(page)).toHaveCount(1);
  await expect(registros(page)).toContainText('Ocorrência 222');
  await expect(registros(page)).toContainText('1 foto');
  await page.getByRole('button', { name: 'Fechar' }).last().click();
  await page.getByRole('button', { name: 'Últimos acionamentos' }).click();
  await expect(registros(page)).toHaveCount(1);
});

test('Excluir pergunta antes e tira do histórico', async ({ page }) => {
  await page.goto('/m/acionamento/index.html');
  await obrigatorios(page, '333');
  await page.locator('#btn-finalizar').click();
  await registros(page).getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByRole('button', { name: 'Cancelar' })).toBeFocused(); // Enter por engano não apaga
  await page.getByRole('button', { name: 'Excluir', exact: true }).last().click();
  await expect(page.locator('.balao').last()).toHaveText('Acionamento excluído do histórico.');
  await page.getByRole('button', { name: 'Últimos acionamentos' }).click();
  await expect(janela(page)).toContainText('Nenhum acionamento finalizado ainda.');
});

test('APK: Baixar, Abrir e Compartilhar entregam o PDF ao Android', async ({ page }) => {
  await ponte(page);
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    const chamadas: [string, string, string][] = [];
    w.__pdf = chamadas;
    const guarda = (acao: string, resposta: string) => (b64: string, nome: string) => {
      chamadas.push([acao, b64.slice(0, 8), nome]);
      return resposta;
    };
    Object.assign(window.FerramentasAndroid!, {
      saveFile: guarda('saveFile', 'salvo:Acionamento (1).pdf'),
      openFile: guarda('openFile', ''),
      shareFile: guarda('shareFile', ''),
      setSystemBars: () => undefined,
      installUpdate: () => '',
      abrirWhatsApp: () => '',
      enviarFotos: () => '',
      fotoPendente: () => '',
    });
  });
  await page.goto('/m/acionamento/index.html');
  await obrigatorios(page, '444');
  await page.locator('#btn-finalizar').click();
  for (const nome of ['Baixar PDF', 'Abrir PDF', 'Compartilhar']) await registros(page).getByRole('button', { name: nome }).click();
  await expect(page.locator('.balao', { hasText: 'Salvo em Downloads: Acionamento (1).pdf' })).toBeVisible();
  await expect(registros(page)).not.toContainText('PDF não baixado');
  const chamadas = await page.evaluate(() => (window as unknown as { __pdf: [string, string, string][] }).__pdf);
  expect(chamadas.map(([acao]) => acao)).toEqual(['saveFile', 'openFile', 'shareFile']);
  for (const [, b64, nome] of chamadas) {
    expect(b64).toBe('JVBERi0x'); // "%PDF-1" em base64
    expect(nome).toMatch(/^Acionamento_de_Manutencao_\d{2}-\d{2}-\d{4}\.pdf$/);
  }
});

test('o histórico guarda só os 10 últimos e avisa antes de descartar um PDF não baixado', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('semeado')) return;
    sessionStorage.setItem('semeado', '1');
    const historico = Array.from({ length: 10 }, (_, i) => ({
      id: `r${i}`,
      dados: { ocorrencia: String(100 + i) },
      finalizadoEm: `2026-12-${String(10 - i).padStart(2, '0')}T10:00:00.000Z`,
      baixadaEm: '',
      fotos: 0,
    }));
    localStorage.setItem('ferramentas:acionamento:v1', JSON.stringify({ versao: 1, rascunho: {}, historico, reaberta: null }));
  });
  await page.goto('/m/acionamento/index.html');
  await obrigatorios(page, '555');
  await page.locator('#btn-finalizar').click();
  await expect(janela(page)).toContainText('Ocorrência 109');
  await page.getByRole('button', { name: 'Finalizar mesmo assim' }).click();
  await page.getByRole('button', { name: 'Fechar' }).last().click();
  await page.getByRole('button', { name: 'Últimos acionamentos' }).click();
  await expect(registros(page)).toHaveCount(10);
  await expect(registros(page).first()).toContainText('Ocorrência 555');
  await expect(janela(page)).not.toContainText('Ocorrência 109');
});

test('toque duplo em Finalizar guarda um acionamento só (não um segundo em branco)', async ({ page }) => {
  await page.goto('/m/acionamento/index.html');
  await obrigatorios(page, '666');
  await page.locator('#fotoGaleria').setInputFiles([{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: JPG }]);
  await expect(page.locator('#fotoInfo')).toHaveText('1 foto(s) anexada(s).');
  await page.locator('#btn-finalizar').dblclick();
  await expect(registros(page)).toHaveCount(1);
  await page.getByRole('button', { name: 'Fechar' }).last().click();
  await page.getByRole('button', { name: 'Últimos acionamentos' }).click();
  await expect(registros(page)).toHaveCount(1);
  await expect(registros(page)).toContainText('1 foto');
});

test('durante uma correção, Editar outro acionamento fica desativado (a correção não se perde)', async ({ page }) => {
  await page.goto('/m/acionamento/index.html');
  for (const n of ['701', '702']) {
    await obrigatorios(page, n);
    await page.locator('#btn-finalizar').click();
    await page.getByRole('button', { name: 'Fechar' }).last().click();
  }
  await page.getByRole('button', { name: 'Últimos acionamentos' }).click();
  await registros(page).filter({ hasText: 'Ocorrência 701' }).getByRole('button', { name: 'Editar' }).click();
  await page.getByRole('button', { name: 'Editar acionamento' }).click();
  // Mesmo apagando tudo do formulário, a correção do 701 continua em andamento.
  for (const id of ['ocorrencia', 'equipe', 'endereco']) await page.locator(`#${id}`).fill('');
  await page.getByRole('button', { name: 'Últimos acionamentos' }).click();
  await expect(registros(page)).toHaveCount(1);
  await expect(registros(page).getByRole('button', { name: 'Editar' })).toBeDisabled();
});
