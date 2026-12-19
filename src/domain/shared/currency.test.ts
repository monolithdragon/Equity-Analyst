import { describe, expect, it } from 'vitest';
import { currencyCode, isCurrencyCode } from './currency';
import { DomainValidationError } from './errors';

describe('currencyCode', () => {
  it('három nagybetűs kódot elfogad', () => {
    expect(currencyCode('HUF')).toBe('HUF');
    expect(currencyCode('GBX')).toBe('GBX');
  });

  it.each(['huf', 'HU', 'HUFF', '', 'H1F'])('érvénytelen kódot elutasít: %j', (input) => {
    expect(isCurrencyCode(input)).toBe(false);
    expect(() => currencyCode(input)).toThrow(DomainValidationError);
  });
});
