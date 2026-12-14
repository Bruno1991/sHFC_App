import type { Page } from '@playwright/test';
import type { Estado, Nova } from './web/update';

export const ESTILOS: readonly string[];
export const SO_CLARO: readonly string[];
export const APARENCIAS: readonly { estilo: string; tema: 'light' | 'dark'; nome: string }[];
export function semAnimacao(page: Page): Promise<unknown>;
export function violacoes(page: Page, tela: string): Promise<string[]>;
export const NO_HUB: Estado;
export function separado(id: string, versao?: string, nova?: Nova | null): Estado;
export function ponte(page: Page, estado?: Estado): Promise<void>;
