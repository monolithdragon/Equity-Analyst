import { MINUS_SIGN } from './constants';

/**
 * A formázók számot vagy decimális SZÖVEGET fogadnak (pl. "1234.5678").
 * A szöveg pontosan formázódik (nincs lebegőpontos kerekítési hiba) – a Decimal értékek így érkeznek majd.
 * FIGYELEM: a formázók csak megjelenítésre valók, számításra soha.
 */
export type NumericInput = number | string;

const DECIMAL_STRING = /^-?\d+(\.\d+)?$/;

export function toFormattable(value: NumericInput): number | Intl.StringNumericLiteral {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new RangeError('A formázandó szám nem véges (NaN vagy végtelen).');
    }
    return value;
  }
  if (!DECIMAL_STRING.test(value)) {
    throw new RangeError(`Érvénytelen decimális szöveg: "${value}"`);
  }
  return value as Intl.StringNumericLiteral;
}

export function withTypographicMinus(text: string): string {
  return text.replaceAll('-', MINUS_SIGN);
}
