import type { Page } from '@playwright/test';
import type { Estado } from '../../comum/update';

/**
 * Ponte do Android de mentira (Ponte.kt), com os métodos que toda página chama ao abrir. Vai antes dos scripts do
 * teste, que trocam só o que conferem (`Object.assign(window.FerramentasAndroid, {...})`).
 */
export const SEM_NOVIDADE: Estado = { casca: { versao: '1.0.0', nova: null }, modulos: [] };

export async function ponte(page: Page, estado: Estado = SEM_NOVIDADE): Promise<void> {
  await page.addInitScript((e) => {
    const w = window as unknown as Record<string, unknown>;
    w.chamadas = [];
    const anota = (nome: string) => (...args: unknown[]) => {
      (w.chamadas as unknown[]).push([nome, ...args]);
      return '';
    };
    w.estadoAndroid = e;
    w.FerramentasAndroid = {
      setSystemBars: () => undefined,
      fotoPendente: () => '',
      estado: () => JSON.stringify(w.estadoAndroid),
      procurar: anota('procurar'),
      atualizar: anota('atualizar'),
      pronto: anota('pronto'),
    };
  }, estado);
}
