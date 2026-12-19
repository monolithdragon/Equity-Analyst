import { describe, expect, it } from 'vitest';
import { D, dec, isDecimalString, toDecimalString } from './decimal';
import { DomainValidationError } from './errors';

describe('dec', () => {
  it('banki kerekítéssel kerekít (1.005 → 1.00, 1.015 → 1.02)', () => {
    expect(dec('1.005').toFixed(2)).toBe('1.00');
    expect(dec('1.015').toFixed(2)).toBe('1.02');
  });

  it('pontosan számol ott, ahol a lebegőpontos szám téved (0.1 + 0.2)', () => {
    expect(toDecimalString(dec('0.1').plus(dec('0.2')))).toBe('0.3');
  });

  it('34 értékes jegyet megőriz', () => {
    const value = '1234567890.123456789012345678901234';
    expect(toDecimalString(dec(value))).toBe(value);
  });

  it('negatív és egész számot is elfogad', () => {
    expect(toDecimalString(dec('-42'))).toBe('-42');
    expect(toDecimalString(dec('-0.5'))).toBe('-0.5');
  });

  it.each(['abc', '', ' 1', '1,5', '1e5', '+1', '.5', '1.', 'NaN', 'Infinity'])(
    'érvénytelen szöveget elutasít: %j',
    (input) => {
      expect(() => dec(input)).toThrow(DomainValidationError);
      expect(() => dec(input)).toThrow(RangeError);
    },
  );

  it('Decimal példányt változatlanul továbbad', () => {
    const value = new D('3.14');
    expect(dec(value).equals(value)).toBe(true);
  });
});

describe('toDecimalString', () => {
  it('nagyon kicsi és nagyon nagy számot sem ír exponenssel', () => {
    expect(toDecimalString(dec('0.000000000000000000000000000001'))).toBe(
      '0.000000000000000000000000000001',
    );
    expect(toDecimalString(dec('123456789012345678901234567890'))).toBe(
      '123456789012345678901234567890',
    );
  });
});

describe('isDecimalString', () => {
  it('megkülönbözteti az érvényes és az érvénytelen szöveget', () => {
    expect(isDecimalString('12.50')).toBe(true);
    expect(isDecimalString('12,50')).toBe(false);
  });
});
