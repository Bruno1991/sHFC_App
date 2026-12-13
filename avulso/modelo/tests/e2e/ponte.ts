import type { Page } from '@playwright/test';

/** Ponte do Android de mentira (Ponte.kt), com os métodos que a página chama ao abrir; o teste troca só o que confere. */
export async function ponte(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.chamadas = [];
    w.FerramentasAndroid = { setSystemBars: () => undefined, fotoPendente: () => '', pronto: () => undefined, installUpdate: () => '' };
  });
  await page.route('https://api.github.com/**', (r) => r.abort());
}
