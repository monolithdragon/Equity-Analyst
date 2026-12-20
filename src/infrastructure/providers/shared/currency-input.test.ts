import { describe, expect, it } from 'vitest';
import { toCurrencyCode } from './currency-input';

describe('toCurrencyCode', () => {
  it.each([
    ['EUR', 'EUR'],
    [' USD ', 'USD'],
    ['HUF', 'HUF'],
    ['GBp', 'GBX'],
    ['GBX', 'GBX'],
    ['GBP', 'GBP'],
  ])('%j → %s', (input, expected) => {
    expect(toCurrencyCode(input)).toBe(expected);
  });

  it.each(['ZAc', 'ZAC', 'ILA', 'eur', 'gbp', 'EURO', '', 'None', null, 42])(
    'nem támogatott / érvénytelen (%j) → null (a kis-nagybetű nem „javítódik”)',
    (input) => {
      expect(toCurrencyCode(input)).toBeNull();
    },
  );
});
