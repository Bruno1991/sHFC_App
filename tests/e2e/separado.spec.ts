import { expect, test, type Page } from '@playwright/test';
import { ponte, separado } from 'kit-campo/e2e';

/** O APK separado usa o mesmo módulo do hub: aqui a página é o próprio APK, e a atualização passa pelo instalador. */
const NOVA = { versao: '9.1.0', tamanho: 4_500_000 };
const chamadas = (page: Page) => page.evaluate(() => (window as unknown as { chamadas: unknown[][] }).chamadas);
const evento = (page: Page, detail: object) => page.evaluate((d) => window.dispatchEvent(new CustomEvent('ferramentas-atualizacao', { detail: d })), detail);

for (const id of ['producao', 'acionamento', 'trafo']) {
  test(`${id}: no app separado, atualiza o APK e não fala do hub`, async ({ page }) => {
    await ponte(page, separado(id, '9.0.0', NOVA));
    await page.goto(`/m/${id}/index.html`);
    await expect(page.locator('#link-inicio')).toHaveCount(0);
    await expect(page.getByTestId('update-text')).toContainText('Nova versão 9.1.0 disponível');
    await page.locator('#btn-update').click();
    expect(await chamadas(page)).toContainEqual(['atualizar', 'casca']);
    await evento(page, { tipo: 'casca', status: 'permission' });
    await expect(page.getByTestId('update-text')).toContainText('para App e volte');
    await evento(page, { tipo: 'casca', status: 'installing' });
    await expect(page.getByTestId('update-text')).toContainText('Confirme a instalação da versão 9.1.0');
    await expect(page.locator('body')).not.toContainText('Ferramentas de Campo');
  });
}
