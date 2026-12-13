import { expect, test } from '@playwright/test';
import sharp from 'sharp';

const JPEG = (await sharp({ create: { width: 40, height: 30, channels: 3, background: '#5a5a5a' } }).jpeg().toBuffer()).toString('base64');

test('atualizar da versão 1.0: formulário, histórico, fotos e tema continuam no app, uma vez só', async ({ page }) => {
  // Uma página em branco da mesma origem, para gravar como a 1.0 gravava antes de o app abrir.
  await page.route('**/vazia.html', (r) => r.fulfill({ contentType: 'text/html', body: '' }));
  await page.goto('/vazia.html');
  await page.evaluate(async (jpeg) => {
    const dados = (ocorrencia: string) => ({ casos: ['Poste'], ocorrencia, equipe: 'RO-07', fone: '69999990000' });
    const registro = { id: 'r1', dados: dados('111'), finalizadoEm: '2026-12-10T10:00:00.000Z', baixadaEm: '', fotos: 2 };
    const estado = (ocorrencia: string) => JSON.stringify({ versao: 1, rascunho: dados(ocorrencia), historico: [registro], reaberta: null });
    localStorage.setItem('ermita_acionamento:v1', estado('velho'));
    localStorage.setItem('ermita_acionamento:v1:seq', '3');
    localStorage.setItem('ermita_acionamento:estilo', 'xp');
    localStorage.setItem('ermita_acionamento:theme', 'dark');
    const gravar = (banco: string, versao: number, criar: (db: IDBDatabase) => IDBObjectStore, por: (l: IDBObjectStore) => void) =>
      new Promise<void>((ok) => {
        const req = indexedDB.open(banco, versao);
        req.onupgradeneeded = () => por(criar(req.result));
        req.onsuccess = () => {
          req.result.close();
          ok();
        };
      });
    // A cópia do IndexedDB está uma gravação à frente do localStorage: vale ela.
    await gravar('ermita_acionamento_estado', 1, (db) => db.createObjectStore('estado'), (l) => l.put({ seq: 4, json: estado('222') }, 'v1'));
    const blob = new Blob([Uint8Array.from(atob(jpeg), (c) => c.charCodeAt(0))], { type: 'image/jpeg' });
    await gravar(
      'ermita_acionamento',
      2,
      (db) => {
        const l = db.createObjectStore('fotos', { keyPath: 'id' });
        l.createIndex('grupo', 'grupo');
        return l;
      },
      (l) => [['a', 'r1', 1], ['b', 'r1', 2], ['c', 'atual', 3]].forEach(([id, grupo, ordem]) => l.put({ id, grupo, ordem, blob })),
    );
  }, JPEG);

  await page.goto('/m/__ID__/index.html');
  await expect(page.locator('#ocorrencia')).toHaveValue('222');
  await expect(page.locator('html')).toHaveAttribute('data-estilo', 'xp');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const grupos = () =>
    page.evaluate(
      () =>
        new Promise<string[]>((ok) => {
          const req = indexedDB.open('ferramentas_fotos_acionamento');
          req.onsuccess = () => {
            const tudo = req.result.transaction('fotos').objectStore('fotos').getAll();
            tudo.onsuccess = () => {
              req.result.close();
              ok((tudo.result as { grupo: string }[]).map((f) => f.grupo).sort());
            };
          };
        }),
    );
  expect(await grupos()).toEqual(['atual', 'r1', 'r1']);
  await page.locator('#historico-toggle button, button#historico-toggle').first().click();
  await expect(page.getByRole('dialog').getByTestId('registro')).toContainText('111');
  expect(await page.evaluate(async () => (await indexedDB.databases()).map((b) => b.name).filter((n) => n?.startsWith('ermita')))).toEqual([]);

  // Na segunda abertura nada é trazido de novo por cima do que mudou.
  await page.keyboard.press('Escape');
  await page.locator('#ocorrencia').fill('333');
  await page.reload();
  await expect(page.locator('#ocorrencia')).toHaveValue('333');
  expect(await grupos()).toEqual(['atual', 'r1', 'r1']);
});
