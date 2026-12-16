import { describe, expect, it } from 'vitest';
import { maiusculas } from 'kit-campo/texto';

describe('maiusculas', () => {
  it('põe em maiúsculas do português e tira os espaços das pontas', () => {
    expect(maiusculas('  conceição çã ')).toBe('CONCEIÇÃO ÇÃ');
  });
  it('vazio (ou só espaços) vira o substituto', () => {
    expect(maiusculas('   ', '—')).toBe('—');
    expect(maiusculas('')).toBe('');
  });
});
