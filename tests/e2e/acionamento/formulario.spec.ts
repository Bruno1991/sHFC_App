import { expect, test, type Page } from '@playwright/test';
import { ponte } from '../ponte';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const ORIGINAL = pathToFileURL('design/acionamento-manutencao-pagina.html').href;

/** PNG de verdade (cor sólida, 2400×1200), para o app reduzir e converter em JPEG como faria com a foto da câmera. */
const PNG = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: '#5a5a5a' } }).png().toBuffer();

const foto = (nome: string) => ({ name: nome, mimeType: 'image/png', buffer: PNG });

/** As mesmas ações no modelo original (caixas dentro do rótulo) e no app (botões de escolha): os ids dos campos são iguais. */
async function preencher(page: Page): Promise<void> {
  const marcar = (name: string, value: string) =>
    page
      .locator(`button[data-grupo="${name}"][data-valor="${value}"]`)
      .or(page.locator('label').filter({ has: page.locator(`input[name="${name}"][value="${value}"]`) }))
      .click();
  await marcar('caso', 'Poste');
  await marcar('caso', 'Vegetação');
  await marcar('q0', 'Sim');
  await marcar('q2', 'N/A');
  await marcar('q4', 'Não');
  await page.locator('#ocorrencia').fill(' 2026123 ');
  await page.locator('#equipe').fill('Equipe RO-07');
  await page.locator('#endereco').fill('Linha 45, km 3\nentrada após a ponte');
  await marcar('acesso', '__outro');
  await page.locator('#acesso_outro').fill('Só de trator');
  await marcar('comunicacao', 'Sem sinal');
  await marcar('comunicacao', 'Rádio');
  await marcar('rede_primaria', 'Compacta (spacer)');
  await page.locator('#bitola').selectOption('__outro');
  await page.locator('#bitola_outro').fill('25 mm² CA');
  await marcar('rede_secundaria', 'Não possui');
  await page.locator('#identificado').fill('Galho sobre a fase B');
  await page.locator('#servico').fill('Poda e reaperto');
  await page.locator('#material').fill('Conector cunha');
}

test('a mensagem é idêntica à do formulário original com as mesmas respostas', async ({ page, context }) => {
  const original = await context.newPage();
  await original.goto(ORIGINAL);
  await preencher(original);
  const esperado = await original.locator('#preview').textContent();
  expect(esperado).toContain('*Caso:* Vegetação, Poste');

  await page.goto('/m/acionamento/index.html');
  await preencher(page);
  await expect(page.locator('#preview')).toHaveText(esperado!, { useInnerText: false });
});

test('obrigatórios: marca o que falta, avisa e desmarca ao preencher', async ({ page }) => {
  let abriu = '';
  await page.exposeFunction('registrarAbertura', (url: string) => (abriu = url));
  await page.addInitScript(() => {
    window.open = ((url: string) => (window as unknown as { registrarAbertura: (u: string) => void }).registrarAbertura(url)) as typeof window.open;
  });
  await page.goto('/m/acionamento/index.html');
  await page.locator('#btnEnviar').click();
  await expect(page.locator('.balao')).toHaveText('Preencha os campos obrigatórios (*)');
  for (const id of ['ocorrencia', 'equipe', 'endereco', 'acesso']) await expect(page.locator(`#${id}`)).toHaveClass(/faltando/);
  await expect(page.locator('#ocorrencia')).toHaveAttribute('aria-invalid', 'true');

  await page.locator('#ocorrencia').fill('1');
  await expect(page.locator('#ocorrencia')).not.toHaveClass(/faltando/);
  await page.locator('#equipe').fill('E1');
  await page.locator('#endereco').fill('Rua A');
  // "Outro" sem texto: o que falta passa a ser o campo Outro.
  await page.locator('[data-grupo="acesso"][data-valor="__outro"]').click();
  await expect(page.locator('#acesso')).not.toHaveClass(/faltando/);
  await page.locator('#btnEnviar').click();
  await expect(page.locator('#acesso_outro')).toHaveClass(/faltando/);
  expect(abriu).toBe('');

  await page.locator('#acesso_outro').fill('Barco');
  await page.locator('#fone').fill('+55 (69) 99999-0000');
  await page.locator('#btnEnviar').click();
  await expect.poll(() => abriu).toMatch(/^https:\/\/wa\.me\/5569999990000\?text=\*ACIONAMENTO/);
});

test('o preenchido e as fotos continuam depois de fechar e abrir o app', async ({ page }) => {
  await page.goto('/m/acionamento/index.html');
  await preencher(page);
  await page.locator('#fotoGaleria').setInputFiles([foto('a.png'), foto('b.png')]);
  await expect(page.locator('#fotoInfo')).toHaveText('2 foto(s) anexada(s).');

  await page.reload();
  await expect(page.locator('#ocorrencia')).toHaveValue(' 2026123 ');
  await expect(page.locator('[data-grupo="caso"][data-valor="Poste"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#acesso_outro')).toBeVisible();
  await expect(page.locator('#acesso_outro')).toHaveValue('Só de trator');
  await expect(page.locator('#rede_primaria_outro')).toBeHidden();
  await expect(page.locator('#bitola')).toHaveValue('__outro');
  await expect(page.locator('#fotoInfo')).toHaveText('2 foto(s) anexada(s).');

  // A foto foi reduzida para JPEG de no máximo 1600 px.
  const tamanho = await page.locator('#thumbs img').first().evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    return [img.naturalWidth, img.naturalHeight];
  });
  expect(tamanho).toEqual([1600, 800]);

  await page.getByRole('button', { name: 'Remover foto 1' }).click();
  await expect(page.locator('#fotoInfo')).toHaveText('1 foto(s) anexada(s).');
  await page.reload();
  await expect(page.locator('#fotoInfo')).toHaveText('1 foto(s) anexada(s).');
});

test('Limpar pergunta antes, apaga tudo e guarda só o número do WhatsApp', async ({ page }) => {
  await page.goto('/m/acionamento/index.html');
  await preencher(page);
  await page.locator('#fone').fill('5569999990000');
  await page.locator('#fotoCamera').setInputFiles([foto('c.png')]);
  await expect(page.locator('#fotoInfo')).toHaveText('1 foto(s) anexada(s).');

  await page.locator('#btnLimpar').click();
  await expect(page.getByRole('dialog')).toContainText('Limpar todas as respostas e fotos?');
  await expect(page.getByRole('button', { name: 'Cancelar' })).toBeFocused(); // Enter por engano não apaga
  await page.getByRole('dialog').getByRole('button', { name: 'Limpar', exact: true }).click();

  await expect(page.locator('#ocorrencia')).toHaveValue('');
  await expect(page.locator('[data-grupo="caso"][aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('#acesso_outro')).toBeHidden();
  await expect(page.locator('#fone')).toHaveValue('5569999990000');
  await expect(page.locator('#fotoInfo')).toHaveText('Nenhuma foto anexada.');
  await page.reload();
  await expect(page.locator('#equipe')).toHaveValue('');
  await expect(page.locator('#fone')).toHaveValue('5569999990000');
  await expect(page.locator('#fotoInfo')).toHaveText('Nenhuma foto anexada.');
});

test('Copiar põe a mensagem na área de transferência', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/m/acionamento/index.html');
  await preencher(page);
  await page.locator('#btnCopiar').click();
  await expect(page.locator('.balao')).toHaveText('Texto copiado!');
  // A área de transferência do Windows devolve \r\n; o app copia \n.
  const copiado = await page.evaluate(() => navigator.clipboard.readText().then((t) => t.replace(/\r\n/g, '\n')));
  expect(copiado).toBe(await page.locator('#preview').textContent());
});

/** Simula o APK: a ponte do Android registra o que recebeu. */
async function comoApk(page: Page): Promise<void> {
  await ponte(page);
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    Object.assign(window.FerramentasAndroid!, {
      saveFile: () => 'salvo:x.pdf',
      openFile: () => '',
      shareFile: () => '',
      setSystemBars: () => undefined,
      installUpdate: () => '',
      abrirWhatsApp: (url: string) => {
        w.__link = url;
        return '';
      },
      fotoPendente: () => '',
      enviarFotos: (texto: string, fotos: string) => {
        w.__fotos = { texto, fotos: JSON.parse(fotos) as string[] };
        return '';
      },
    });
  });
}

test('APK sem fotos: abre o WhatsApp pelo Android com o texto pronto', async ({ page }) => {
  await comoApk(page);
  await page.goto('/m/acionamento/index.html');
  await preencher(page);
  await page.locator('#btnEnviar').click();
  const link = await page.evaluate(() => (window as unknown as { __link?: string }).__link);
  expect(link).toBe(`https://wa.me/?text=${encodeURIComponent((await page.locator('#preview').textContent())!)}`);
});

test('APK com fotos: manda texto e JPEGs ao Android e copia o texto', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await comoApk(page);
  await page.goto('/m/acionamento/index.html');
  await preencher(page);
  await page.locator('#fotoGaleria').setInputFiles([foto('a.png'), foto('b.png')]);
  await expect(page.locator('#fotoInfo')).toHaveText('2 foto(s) anexada(s).');
  await page.locator('#btnEnviar').click();
  await expect(page.locator('.balao')).toContainText('O texto também foi copiado.');

  const enviado = await page.evaluate(() => (window as unknown as { __fotos?: { texto: string; fotos: string[] } }).__fotos);
  const mensagem = await page.locator('#preview').textContent();
  expect(enviado?.texto).toBe(mensagem);
  expect(enviado?.fotos).toHaveLength(2);
  for (const b64 of enviado!.fotos) expect(b64.startsWith('/9j/')).toBe(true); // JPEG em base64, sem prefixo data:
  expect(await page.evaluate(() => navigator.clipboard.readText().then((t) => t.replace(/\r\n/g, '\n')))).toBe(mensagem);
});

test('voltar do Android fecha a janela aberta antes de sair', async ({ page }) => {
  await page.goto('/m/acionamento/index.html');
  await expect(page.locator('#ocorrencia')).toBeVisible(); // o app monta depois de ler o espelho do IndexedDB
  expect(await page.evaluate(() => window.ferramentasBack?.())).toBe(false);
  await page.locator('#btnLimpar').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(() => window.ferramentasBack?.())).toBe(true);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('tema: a escolha vale na hora e continua ao reabrir', async ({ page }) => {
  await page.goto('/m/acionamento/index.html');
  await expect(page.locator('html')).toHaveAttribute('data-estilo', 'moderno');
  await page.getByRole('button', { name: 'Escolher o tema' }).click();
  await page.locator('[data-estilo-opcao="win98"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-estilo', 'win98');
  await page.getByRole('button', { name: 'Usar tema escuro' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-estilo', 'win98');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('rodapé com o dono do app e a versão', async ({ page }) => {
  await page.goto('/m/acionamento/index.html');
  await expect(page.locator('footer')).toContainText('© Ermita App');
  await expect(page.locator('#app-version')).toContainText('Versão 1.');
});

test('botões como os da Folha e do Trafo: colunas iguais, Transformador sozinho embaixo e nada fixo na tela', async ({ page }) => {
  await page.goto('/m/acionamento/index.html');
  const caixa = async (v: string) => (await page.locator(`[data-grupo="caso"][data-valor="${v}"]`).boundingBox())!;
  const [veg, cond, iso, poste, trafo] = await Promise.all(['Vegetação', 'Condutor', 'Isolador', 'Poste', 'Transformador'].map(caixa));
  expect(cond!.y).toBe(veg!.y);
  expect(poste!.y).toBe(iso!.y);
  expect(iso!.y).toBeGreaterThan(veg!.y);
  expect(trafo!.y).toBeGreaterThan(iso!.y);
  expect([iso!.x, trafo!.x]).toEqual([veg!.x, veg!.x]);
  for (const b of [cond, iso, poste]) expect([b!.width, b!.height]).toEqual([veg!.width, veg!.height]);

  // Só o topo acompanha a rolagem; Limpar, Copiar e Enviar ficam no fim do formulário.
  const fixos = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => getComputedStyle(e).position === 'fixed').map((e) => e.id));
  expect(fixos.sort()).toEqual(['modal', 'toast-container']);
  expect(await page.locator('#f input:is([type="checkbox"], [type="radio"])').count()).toBe(0);
});

test('tipo de caso: cada toque marca ou desmarca; confirmação: só uma resposta vale', async ({ page }) => {
  await page.goto('/m/acionamento/index.html');
  const b = (g: string, v: string) => page.locator(`[data-grupo="${g}"][data-valor="${v}"]`);
  await b('caso', 'Poste').click();
  await b('caso', 'Condutor').click();
  await b('caso', 'Poste').click();
  await expect(page.locator('[data-grupo="caso"][aria-pressed="true"]')).toHaveText(['Condutor']);
  await b('q0', 'Sim').click();
  await b('q0', 'N/A').click();
  await expect(page.locator('[data-grupo="q0"][aria-pressed="true"]')).toHaveText(['N/A']);
});
