// Roda contra o build de produção (`pnpm build` antes), no Chrome instalado, com tela de celular.
import { defineConfig, devices } from '@playwright/test';
import { lerApp } from './scripts/app.mjs';

const url = `http://localhost:${lerApp().porta}`;

export default defineConfig({
  testDir: `${process.cwd()}/tests/e2e`,
  // Referências sem o sufixo do sistema: os estilos calculados (temas.spec.ts) são iguais no Windows e no Linux.
  snapshotPathTemplate: '{testDir}/__snapshots__/{testFilePath}/{arg}{ext}',
  fullyParallel: true,
  reporter: 'list',
  use: {
    ...devices['Pixel 7'],
    channel: 'chrome',
    baseURL: url,
    locale: 'pt-BR',
    timezoneId: 'America/Porto_Velho',
  },
  webServer: { command: 'pnpm preview', url, reuseExistingServer: !process.env.CI },
});
