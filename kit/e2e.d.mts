import type { Page } from '@playwright/test';
import type { Estado, Nova } from './web/update';

export const NO_HUB: Estado;
export function separado(id: string, versao?: string, nova?: Nova | null): Estado;
export function ponte(page: Page, estado?: Estado): Promise<void>;
