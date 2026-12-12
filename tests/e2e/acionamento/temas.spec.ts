import { expect, test, type Page } from '@playwright/test';

/**
 * Referência de estilos de cada tema (claro e escuro), como no Ferracine Prod: cores, bordas, biséis, raios e fontes
 * calculados das peças principais (topo, cartão, escolhas, campo, botões, barra de ações, janela do histórico). Uma
 * regra de CSS que perde por especificidade, ou um tema que muda sem querer, muda o arquivo de referência. Sem medidas
 * de tamanho: o resultado é o mesmo no Windows e no Linux.
 * Mudou de propósito? `pnpm test:e2e temas --update-snapshots` e confira a diferença no git.
 */

const ESTILOS = ['moderno', 'floresta', 'sol-forte', 'win98', 'xp', 'win10'] as const;
const PROPS = [
  'color',
  'backgroundColor',
  'backgroundImage',
  'borderTopColor',
  'borderTopWidth',
  'borderTopStyle',
  'borderBottomColor',
  'borderBottomWidth',
  'borderTopLeftRadius',
  'boxShadow',
  'fontFamily',
  'fontWeight',
  'outlineStyle',
  'textShadow',
] as const;

const REGISTRO = { id: 'r1', dados: { ocorrencia: '1200008' }, finalizadoEm: '2026-12-10T10:00:00.000Z', baixadaEm: '', fotos: 0 };
const DADOS = JSON.stringify({ versao: 1, rascunho: { casos: ['Poste'] }, historico: [REGISTRO], reaberta: null });

async function estilos(page: Page, alvos: Record<string, string>): Promise<Record<string, Record<string, string>>> {
  return page.evaluate(
    ([alvos, props]) =>
      Object.fromEntries(
        Object.entries(alvos).map(([nome, sel]) => {
          const el = document.querySelector(sel);
          if (!el) return [nome, { ausente: sel }];
          const cs = getComputedStyle(el);
          return [nome, Object.fromEntries(props.map((p) => [p, cs[p as keyof CSSStyleDeclaration] as string]))];
        }),
      ),
    [alvos, PROPS] as const,
  );
}

for (const estilo of ESTILOS) {
  for (const tema of ['light', 'dark'] as const) {
    test(`estilos do tema ${estilo} (${tema === 'light' ? 'claro' : 'escuro'}) iguais à referência`, async ({ page }) => {
      await page.addInitScript(
        ([dados, estilo, tema]) => {
          if (sessionStorage.getItem('semeado')) return;
          sessionStorage.setItem('semeado', '1');
          localStorage.setItem('ferramentas:acionamento:v1', dados);
          localStorage.setItem('ferramentas:estilo', estilo);
          localStorage.setItem('ferramentas:theme', tema);
        },
        [DADOS, estilo, tema] as const,
      );
      await page.goto('/m/acionamento/index.html');
      await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
      await expect(page.locator('#ocorrencia')).toBeVisible();
      const r: Record<string, unknown> = {};
      r.painel = await estilos(page, {
        body: 'body',
        barra: '.barra-app',
        botaoTopo: '#historico-toggle',
        card: '#app .card',
        tituloCard: '#app .card h2',
        escolhaMarcada: '.escolha:has(input[value="Poste"])',
        escolhaLivre: '.escolha:has(input[value="Isolador"])',
        campo: '#ocorrencia',
        tirarFoto: '#app button.border-dashed',
        finalizar: '#btn-finalizar',
        barraAcoes: '.barra-acoes',
        limpar: '#btnLimpar',
        copiar: '#btnCopiar',
        enviar: '#btnEnviar',
        rodape: 'footer',
      });
      await page.locator('#historico-toggle').click();
      r.janela = await estilos(page, {
        janela: '.janela',
        titulo: '.janela-titulo',
        fechar: '.btn-fechar',
        baixar: '[role="dialog"] .btn-primary',
        excluir: '[role="dialog"] .btn-perigo',
        rodape: '.janela-rodape',
      });
      expect(JSON.stringify(r, null, 1)).toMatchSnapshot(`${estilo}-${tema}.json`);
    });
  }
}
