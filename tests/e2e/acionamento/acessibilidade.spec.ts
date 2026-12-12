import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/** Auditoria de acessibilidade (axe) em todos os temas, claro e escuro: contraste, rótulos, nomes de botão... */

const ESTILOS = ['moderno', 'floresta', 'sol-forte', 'win98', 'xp', 'win10'] as const;

for (const estilo of ESTILOS) {
  for (const tema of ['light', 'dark'] as const) {
    test(`acessibilidade do tema ${estilo} (${tema === 'light' ? 'claro' : 'escuro'}): sem violações`, async ({ page }) => {
      await page.addInitScript(
        ([estilo, tema]) => {
          if (sessionStorage.getItem('semeado')) return;
          sessionStorage.setItem('semeado', '1');
          // Um acionamento no histórico (PDF não baixado), para auditar a janela do histórico com os botões.
          const dados = { ocorrencia: '1200008', equipe: 'RO-PVH-07', endereco: 'Rua A', acesso: { opcao: 'Fácil acesso', outro: '' } };
          const registro = { id: 'r1', dados, finalizadoEm: '2026-12-10T10:00:00.000Z', baixadaEm: '', fotos: 0 };
          localStorage.setItem('ferramentas:acionamento:v1', JSON.stringify({ versao: 1, rascunho: {}, historico: [registro], reaberta: null }));
          localStorage.setItem('ferramentas:estilo', estilo);
          localStorage.setItem('ferramentas:theme', tema);
        },
        [estilo, tema] as const,
      );
      await page.goto('/m/acionamento/index.html');
      await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
      const violacoes = async (tela: string) =>
        (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${tela}: ${v.id} (${v.impact}) em ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);

      // Opções marcadas (incluindo Sim/Não/N/A), "Outro" aberto, obrigatórios em vermelho e o aviso na tela.
      for (const [name, value] of [['caso', 'Poste'], ['q0', 'Sim'], ['q1', 'Não'], ['q2', 'N/A'], ['rede_primaria', '__outro']]) {
        await page.locator('label').filter({ has: page.locator(`input[name="${name}"][value="${value}"]`) }).click();
      }
      await page.locator('details summary').click();
      await page.locator('#btnEnviar').click();
      await expect(page.locator('.balao')).toBeVisible();
      const achadas = await violacoes('formulário');

      await page.getByRole('button', { name: 'Últimos acionamentos' }).click();
      await expect(page.getByTestId('registro')).toHaveCount(1);
      achadas.push(...(await violacoes('histórico')));
      await page.getByRole('button', { name: 'Fechar' }).last().click();

      await page.getByRole('button', { name: 'Escolher o tema' }).click();
      achadas.push(...(await violacoes('janela de temas')));
      expect(achadas).toEqual([]);
    });
  }
}
