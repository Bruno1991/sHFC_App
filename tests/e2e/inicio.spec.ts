import { expect, test, type Page } from '@playwright/test';
import type { Estado } from 'kit-campo/update';
import { APARENCIAS, NO_HUB, ponte, semAnimacao, violacoes } from 'kit-campo/e2e';
import pacote from '../../package.json' with { type: 'json' };

const versao = pacote.version;

const mod = (id: string, nome: string, extra: Partial<Estado['modulos'][number]> = {}) => ({ id, nome, descricao: 'd', dono: 'x', versao: '1.0.0', nova: null, exigeCasca: false, ...extra });
const NOVA = { versao: '1.1.0', tamanho: 620_000 };
const COM_NOVIDADE: Estado = {
  ...NO_HUB,
  modulos: [mod('producao', 'Folha de Produção'), mod('acionamento', 'Acionamento'), mod('trafo', 'Diagnóstico de Transformador', { nova: NOVA }), mod('outra', 'Ferramenta nova', { versao: null, nova: NOVA })],
};

const INSTALADAS: Estado = { ...NO_HUB, modulos: [mod('producao', 'Folha de Produção'), mod('acionamento', 'Acionamento'), mod('trafo', 'Diagnóstico de Transformador')] };

const chamadas = (page: Page) => page.evaluate(() => (window as unknown as { chamadas: unknown[][] }).chamadas);
const evento = (page: Page, detail: object) => page.evaluate((d) => window.dispatchEvent(new CustomEvent('ferramentas-atualizacao', { detail: d })), detail);

test('o topo da tela inicial: Histórico, lista/grade, Organizar, Tema e dia/noite, sem logo', async ({ page }) => {
  await ponte(page, INSTALADAS);
  await page.goto('/inicio/index.html');
  const botoes = page.locator('header button');
  await expect(botoes).toHaveCount(5);
  for (const [i, rotulo] of ['Histórico', 'Ver em grade', 'Organizar ferramentas', 'Escolher o tema'].entries()) await expect(botoes.nth(i)).toHaveAttribute('aria-label', rotulo);
  await expect(botoes.nth(4)).toHaveAttribute('id', 'theme-toggle');
  await expect(page.locator('header img')).toHaveCount(0);
  await expect(page.locator('footer')).toContainText('© Saile Repo');
});

test('lista ou grade: a escolha fica gravada', async ({ page }) => {
  await ponte(page, INSTALADAS);
  await page.goto('/inicio/index.html');
  await expect(page.locator('#modulos')).toHaveAttribute('data-vista', 'lista');
  await page.locator('#vista-toggle').click();
  await expect(page.locator('#modulos')).toHaveAttribute('data-vista', 'grade');
  await expect(page.locator('#vista-toggle')).toHaveAttribute('aria-label', 'Ver em lista');
  await page.reload();
  await expect(page.locator('#modulos')).toHaveAttribute('data-vista', 'grade');
  await expect(page.locator('#modulos > li')).toHaveCount(3);
});

test('Organizar: setas mudam a ordem na hora, ficam gravadas e "Ordem padrão" volta à das publicações', async ({ page }) => {
  await ponte(page, INSTALADAS);
  await page.goto('/inicio/index.html');
  const ordem = () => page.locator('#modulos > li').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.modulo));
  await page.locator('#organizar-toggle').click();
  await expect(page.locator('[data-mover="producao:sobe"]')).toBeDisabled();
  await expect(page.locator('[data-mover="trafo:desce"]')).toBeDisabled();
  await page.locator('[data-mover="trafo:sobe"]').click();
  await page.locator('[data-mover="trafo:sobe"]').click();
  await expect(page.locator('[data-mover="trafo:sobe"]')).toBeDisabled();
  expect(await ordem()).toEqual(['trafo', 'producao', 'acionamento']);
  await page.getByRole('dialog').getByRole('button', { name: 'Pronto' }).click();
  await page.reload();
  expect(await ordem()).toEqual(['trafo', 'producao', 'acionamento']);
  await page.locator('#organizar-toggle').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ordem padrão' }).click();
  expect(await ordem()).toEqual(['producao', 'acionamento', 'trafo']);
});

test('dentro de cada ferramenta o topo tem só Histórico, Tema e modo dia/noite, e nenhum logo', async ({ page }) => {
  await ponte(page, INSTALADAS);
  for (const [url, historico, dono] of [
    ['/m/producao/index.html', 'Últimas folhas encerradas', 'Ferracine Prod'],
    ['/m/acionamento/index.html', 'Últimos acionamentos', 'Ermita App'],
    ['/m/trafo/index.html', 'Últimos diagnósticos', 'Ermita App'],
  ]) {
    await page.goto(url!);
    const botoes = page.locator('header button');
    await expect(botoes).toHaveCount(3);
    await expect(botoes.nth(0)).toHaveAttribute('aria-label', historico!);
    await expect(botoes.nth(1)).toHaveAttribute('aria-label', 'Escolher o tema');
    await expect(botoes.nth(2)).toHaveAttribute('id', 'theme-toggle');
    await expect(page.locator('header img')).toHaveCount(0);
    await expect(page.locator('footer')).toContainText(`© ${dono}`);
  }
  // A Apresentação de Equipe não tem histórico (só texto para copiar): sobram Tema e dia/noite.
  await page.goto('/m/apresentacao/index.html');
  await expect(page.locator('header button')).toHaveCount(2);
  await expect(page.locator('header button').nth(0)).toHaveAttribute('aria-label', 'Escolher o tema');
  await expect(page.locator('header img')).toHaveCount(0);
  await expect(page.locator('footer')).toContainText('© Ermita App');
});

test('abre cada ferramenta e volta; o tema vale para todas', async ({ page }) => {
  await ponte(page, INSTALADAS);
  await page.goto('/');
  await expect(page.locator('#modulos > li')).toHaveCount(3);
  await page.locator('#estilo-toggle').click();
  await page.locator('[data-estilo-opcao="floresta"]').click();
  for (const id of ['producao', 'acionamento', 'trafo']) {
    await page.goto('/inicio/index.html');
    await page.locator(`[data-modulo="${id}"] a`).click();
    await expect(page).toHaveURL(new RegExp(`/m/${id}/index.html$`));
    await expect(page.locator('html')).toHaveAttribute('data-estilo', 'floresta');
  }
  await page.locator('#link-inicio').click();
  await expect(page).toHaveURL(/\/inicio\/index\.html$/);
});

test('voltar com a lista guardada na memória: aparece o tema trocado dentro da ferramenta', async ({ page }) => {
  await ponte(page, INSTALADAS);
  await page.goto('/inicio/index.html');
  await expect(page.locator('html')).toHaveAttribute('data-estilo', 'moderno');
  await page.evaluate(() => {
    localStorage.setItem('ferramentas:estilo', 'sol-forte');
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await expect(page.locator('html')).toHaveAttribute('data-estilo', 'sol-forte');
});

test('Histórico da tela inicial: mostra o que foi finalizado e abre o histórico da ferramenta', async ({ page }) => {
  await ponte(page, INSTALADAS);
  await page.goto('/inicio/index.html');
  await page.locator('#historico-toggle').click();
  await expect(page.getByRole('dialog')).toContainText('Nada encerrado ainda');
  await page.goto('/m/trafo/index.html');
  await page.locator('#trafo-ia').fill('40');
  await page.locator('#btn-finalizar').click();
  await expect(page.locator('#trafo-ia')).toHaveValue('');
  // Com o formulário vazio, o app tira a entrada extra do histórico (prenderVoltar): a navegação pode cair no meio.
  await expect(() => page.goto('/inicio/index.html')).toPass();
  await page.locator('#historico-toggle').click();
  const item = page.locator('[data-historico="trafo"]');
  await expect(item).toContainText('1 no histórico · 1 sem baixar o PDF');
  await item.click();
  await expect(page).toHaveURL(/\/m\/trafo\/index\.html/);
  await expect(page.getByRole('dialog').getByTestId('registro')).toHaveCount(1);
});

test('atualiza só a ferramenta tocada; as outras não mudam; instala a que ainda não existe', async ({ page }) => {
  await ponte(page, COM_NOVIDADE);
  await page.goto('/inicio/index.html');
  await expect(page.locator('[data-atualizar]')).toHaveCount(2);
  await expect(page.locator('[data-modulo="producao"] button')).toHaveCount(0);
  await expect(page.locator('[data-atualizar="outra"]')).toContainText('Instalar a versão 1.1.0');
  await page.locator('[data-atualizar="trafo"]').click();
  await expect(page.locator('[data-atualizar="trafo"]')).toBeDisabled();
  expect((await chamadas(page)).filter((c) => c[0] === 'atualizar')).toEqual([['atualizar', 'trafo']]);

  await page.evaluate((n) => {
    const e = (window as unknown as { estadoAndroid: { modulos: { id: string; versao: string; nova: unknown }[] } }).estadoAndroid;
    const t = e.modulos.find((m) => m.id === 'trafo')!;
    t.versao = n;
    t.nova = null;
  }, NOVA.versao);
  await evento(page, { tipo: 'modulo', id: 'trafo', ok: true });
  await expect(page.getByTestId('versao-trafo')).toContainText('versão 1.1.0');
  await expect(page.getByTestId('versao-producao')).toContainText('versão 1.0.0');
  await expect(page.locator('[data-atualizar="trafo"]')).toHaveCount(0);

  await page.locator('[data-atualizar="outra"]').click();
  await evento(page, { tipo: 'modulo', id: 'outra', ok: false, erro: 'Sem internet.' });
  await expect(page.locator('.balao').last()).toHaveText('Sem internet.');
  await expect(page.locator('[data-atualizar="outra"]')).toBeEnabled();
});

test('dentro da ferramenta: avisa só a versão dela, troca e recarrega com o preenchido', async ({ page }) => {
  await ponte(page, COM_NOVIDADE);
  await page.goto('/m/producao/index.html');
  await expect(page.locator('#update-banner')).toBeHidden(); // a novidade é do trafo
  await page.goto('/m/trafo/index.html');
  await expect(page.getByTestId('update-text')).toHaveText(/Nova versão 1\.1\.0 disponível \(606 KB\)/);
  expect((await chamadas(page)).some((c) => c[0] === 'pronto' && c[1] === 'trafo')).toBe(true);
  await page.locator('#trafo-ia').fill('33');
  await page.locator('#btn-update').click();
  await expect(page.getByTestId('update-text')).toContainText('Baixando a versão 1.1.0');
  await Promise.all([page.waitForEvent('load'), evento(page, { tipo: 'modulo', id: 'trafo', ok: true })]);
  await expect(page.locator('#trafo-ia')).toHaveValue('33');
});

test('ferramenta com versão nova que exige a casca nova: o aviso antigo some e a busca explica', async ({ page }) => {
  await ponte(page, COM_NOVIDADE);
  await page.goto('/m/trafo/index.html');
  await expect(page.locator('#btn-update')).toBeVisible();
  await page.evaluate(() => {
    const m = (window as unknown as { estadoAndroid: { modulos: { id: string; nova: unknown; exigeCasca: boolean }[] } }).estadoAndroid.modulos.find((x) => x.id === 'trafo')!;
    m.nova = null;
    m.exigeCasca = true;
  });
  await evento(page, { tipo: 'procura', ok: true });
  await expect(page.locator('#btn-update')).toHaveCount(0);
  await page.locator('#btn-check-update').click();
  await evento(page, { tipo: 'procura', ok: true });
  await expect(page.locator('.balao')).toContainText('atualize antes o Ferramentas de Campo');
});

test('Procurar atualização: responde ao toque; a automática espera uma hora entre consultas', async ({ page }) => {
  await ponte(page);
  await page.goto('/inicio/index.html');
  const procurou = async () => (await chamadas(page)).filter((c) => c[0] === 'procurar').length;
  expect(await procurou()).toBe(1);
  await evento(page, { tipo: 'procura', ok: true });
  await page.reload();
  expect(await procurou()).toBe(0);
  await page.locator('#btn-check-update').click();
  expect(await procurou()).toBe(1);
  await evento(page, { tipo: 'procura', ok: true });
  await expect(page.locator('.balao')).toHaveText(`Você já está na versão mais recente (${versao}).`);
  await page.locator('#btn-check-update').click();
  await evento(page, { tipo: 'procura', ok: false, erro: 'Sem internet agora.' });
  await expect(page.locator('.balao').last()).toHaveText('Sem internet agora.');
});

test('a busca falhou num repositório, mas outro trouxe versão nova para esta página: ela é oferecida', async ({ page }) => {
  await ponte(page, INSTALADAS);
  await page.goto('/m/trafo/index.html');
  await page.evaluate((n) => {
    (window as unknown as { estadoAndroid: Estado }).estadoAndroid.modulos.find((m) => m.id === 'trafo')!.nova = n;
  }, NOVA);
  await page.locator('#btn-check-update').click();
  await evento(page, { tipo: 'procura', ok: false, erro: 'Não foi possível procurar atualização: o GitHub respondeu 503.' });
  await expect(page.getByTestId('update-text')).toContainText('Nova versão 1.1.0');
});

test('a casca se atualiza pelo instalador do Android, passo a passo', async ({ page }) => {
  await ponte(page, { casca: { ...NO_HUB.casca, nova: { versao: '1.0.1', tamanho: 4_500_000 } }, modulos: [mod('trafo', 'Trafo', { exigeCasca: true })] });
  await page.goto('/inicio/index.html');
  await expect(page.locator('[data-modulo="trafo"]')).toContainText('atualize antes o Ferramentas de Campo');
  await page.locator('#btn-update').click();
  expect(await chamadas(page)).toContainEqual(['atualizar', 'casca']);
  await evento(page, { tipo: 'casca', status: 'permission' });
  await expect(page.getByTestId('update-text')).toContainText('Instalar apps desconhecidos');
  await evento(page, { tipo: 'casca', status: 'installing' });
  await expect(page.getByTestId('update-text')).toContainText('Confirme a instalação da versão 1.0.1');
  // Cancelou no instalador: procurar de novo volta a oferecer, sem dizer que ainda está baixando.
  await page.locator('#update-banner').getByRole('button', { name: 'Agora não' }).click();
  await page.locator('#btn-check-update').click();
  await evento(page, { tipo: 'procura', ok: true });
  await expect(page.locator('#btn-update')).toBeVisible();
  await evento(page, { tipo: 'casca', status: 'error', erro: 'Arquivo incompleto.' });
  await expect(page.locator('.balao')).toHaveText('Arquivo incompleto.');
  await expect(page.locator('#btn-update')).toBeVisible();
});

for (const { estilo, tema, nome } of APARENCIAS) {
  test(`acessibilidade da tela inicial no tema ${nome}`, async ({ page }) => {
    await ponte(page, COM_NOVIDADE);
    await page.addInitScript(([e, t]) => {
      localStorage.setItem('ferramentas:estilo', e!);
      localStorage.setItem('ferramentas:theme', t!);
    }, [estilo, tema]);
    await page.goto('/inicio/index.html');
    await semAnimacao(page);
    expect(await violacoes(page, 'tela inicial')).toEqual([]);
    await page.locator('#vista-toggle').click();
    expect(await violacoes(page, 'tela inicial em grade')).toEqual([]);
    await page.locator('#organizar-toggle').click();
    expect(await violacoes(page, 'organizar')).toEqual([]);
  });
}

test('Acionamento e Trafo: as mesmas ações no fim e a mesma janela ao finalizar', async ({ page }) => {
  /** Texto (sem o nome do registro), classes e medidas de cada botão. */
  const botoes = (raiz: string) =>
    page.locator(raiz).evaluateAll((els) => els.map((b) => ({ texto: b.textContent!.replace(/acionamento|diagnóstico/, 'registro'), classe: b.className, largura: b.clientWidth, altura: b.clientHeight })));
  const vistos: Record<string, unknown> = {};
  for (const [id, preencher] of [
    ['acionamento', async () => {
      for (const c of ['ocorrencia', 'equipe', 'endereco']) await page.locator(`#${c}`).fill('1');
      await page.locator('[data-grupo="acesso"][data-valor="Fácil acesso"]').click();
    }],
    ['trafo', async () => page.getByLabel('Fase A (A)').fill('10')],
  ] as const) {
    await page.goto(`/m/${id}/index.html`);
    await preencher();
    const acoes = await botoes('#app > * > div:last-child > button');
    expect(acoes.map((b) => b.texto)).toEqual(['Finalizar registro', 'Copiar', 'Limpar']);
    await page.locator('#btn-finalizar').click();
    await expect(page.getByTestId('registro')).toHaveCount(1);
    const janela = await botoes('[data-testid="registro"] button');
    expect(janela.map((b) => b.texto)).toEqual(['Baixar PDF', 'Abrir PDF', 'Compartilhar', 'Editar', 'Excluir']);
    vistos[id] = { acoes, janela };
  }
  expect(vistos.acionamento).toEqual(vistos.trafo);
});
