import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const URL = '/m/trafo/index.html';

async function medir(page: Page): Promise<void> {
  await page.locator('#trafo-kva').selectOption('75');
  for (const [id, v] of [['ia', '250'], ['ib', '120'], ['ic', '100'], ['in', '30,5'], ['van', '108'], ['vbn', '108'], ['vcn', '108']]) await page.locator(`#trafo-${id}`).fill(v!);
}

test('calcula, finaliza, baixa o PDF, edita e guarda a correção', async ({ page }) => {
  await page.goto(URL);
  await medir(page);
  await page.locator('#btn-calcular-trafo').click();
  await expect(page.getByTestId('trafo-carregamento')).toHaveText('127,0%');
  await expect(page.getByTestId('trafo-repotencializacao')).toContainText('Transformador Recomendado: 112,5 kVA');
  await expect(page.getByTestId('trafo-classificacao')).toHaveText('CRÍTICA');
  await expect(page.locator('#trafo-consolidado')).toContainText('Recomendação: ELEVAR 2 TAP(s)');
  await page.locator('#trafo-ia').fill('150'); // o resultado acompanha a digitação
  await expect(page.getByTestId('trafo-carregamento')).toHaveText('76,2%');

  await page.reload(); // o digitado fica
  await expect(page.locator('#trafo-ia')).toHaveValue('150');
  await expect(page.locator('#trafo-kva')).toHaveValue('75');

  await page.locator('#btn-finalizar').click();
  const registro = page.getByRole('dialog').getByTestId('registro');
  await expect(registro).toContainText('75 kVA Trifásico 127/220 V');
  const download = page.waitForEvent('download');
  await registro.getByRole('button', { name: 'Baixar PDF' }).click();
  const pdf = await download;
  expect(pdf.suggestedFilename()).toMatch(/^Diagnostico_de_Transformador_75kVA_\d\d-\d\d-\d{4}\.pdf$/);
  expect((await readFile(await pdf.path())).subarray(0, 5).toString()).toBe('%PDF-');
  await expect(page.locator('#trafo-ia')).toHaveValue('');

  await registro.getByRole('button', { name: 'Editar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Editar diagnóstico' }).click();
  await expect(page.getByTestId('corrigindo')).toBeVisible();
  await expect(page.getByTestId('trafo-carregamento')).toHaveText('76,2%'); // corrigindo já abre com o resultado
  await page.locator('#trafo-ia').fill('160');
  await page.locator('#btn-finalizar').click();
  await expect(page.getByRole('dialog').getByTestId('registro')).toHaveCount(1);
});

test('sem medida ou com valor que não é número não calcula nem finaliza; a tensão nominal é só exemplo', async ({ page }) => {
  await page.goto(URL);
  await expect(page.locator('#trafo-van')).toHaveValue('');
  await expect(page.locator('#trafo-van')).toHaveAttribute('placeholder', 'Ex.: 127');
  await page.locator('#btn-finalizar').click();
  await expect(page.locator('.balao')).toHaveText('Informe pelo menos uma corrente de fase ou tensão.');
  await page.locator('#trafo-ia').fill('12A');
  await page.locator('#btn-calcular-trafo').click();
  await expect(page.locator('#trafo-ia')).toHaveClass(/faltando/);
  await expect(page.locator('.balao').last()).toHaveText('Digite só o número em: Fase A (A).');
  await expect(page.locator('#resultado-trafo')).toBeEmpty();
});

test('monofásico: só as fases A e B, AB na fase-fase e os trafos da classe', async ({ page }) => {
  await page.goto(URL);
  await page.locator('#trafo-ic').fill('10');
  await page.locator('#trafo-classe').selectOption('115/230');
  await expect(page.locator('#trafo-ic')).toHaveCount(0);
  await expect(page.locator('#trafo-vab')).toBeVisible();
  await expect(page.locator('#trafo-vbc')).toHaveCount(0);
  await expect(page.locator('#trafo-kva option')).toHaveText(['5 kVA', '10 kVA', '15 kVA', '25 kVA', '30 kVA']);
});

for (const estilo of ['moderno', 'floresta', 'sol-forte', 'win98', 'xp', 'win10']) {
  for (const tema of ['light', 'dark']) {
    test(`acessibilidade do tema ${estilo} (${tema}): com o resultado na tela`, async ({ page }) => {
      await page.addInitScript(([e, t]) => {
        localStorage.setItem('ferramentas:estilo', e!);
        localStorage.setItem('ferramentas:theme', t!);
      }, [estilo, tema]);
      await page.goto(URL);
      await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
      await medir(page);
      await page.locator('#btn-calcular-trafo').click();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
}
