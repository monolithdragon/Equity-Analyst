import { describe, expect, it } from 'vitest';
import { toDecimalInput } from './decimal-input';

describe('toDecimalInput', () => {
  it.each([
    [366.01, '366.01'],
    [0.0027324, '0.0027324'],
    [1.071, '1.071'],
    [1e-7, '0.0000001'],
    [45427144000000, '45427144000000'],
    [-12.5, '-12.5'],
    [0, '0'],
  ])('JSON-szám %s → %s', (input, expected) => {
    expect(toDecimalInput(input)).toBe(expected);
  });

  it.each([
    ['187.2000', '187.2000'],
    [' 42 ', '42'],
    ['-0.5', '-0.5'],
  ])('decimális szöveg %j → %j (a záró nullák maradnak)', (input, expected) => {
    expect(toDecimalInput(input)).toBe(expected);
  });

  it.each([NaN, Infinity, -Infinity, 'None', '', '1e5', '1,5', '+3', null, undefined, {}, true])(
    'nem értelmezhető érték (%j) → null, nem 0',
    (input) => {
      expect(toDecimalInput(input)).toBeNull();
    },
  );
});
