import { LOCALE } from './constants';
import type { FormatNumberOptions } from './number';
import { type NumericInput, toFormattable, withTypographicMinus } from './numeric-input';

/** A bemenet TÖRT (0.1234 = 12,34%). */
export function formatPercent(fraction: NumericInput, options: FormatNumberOptions = {}): string {
  const { decimals = 2, signDisplay = 'auto' } = options;
  const formatter = new Intl.NumberFormat(LOCALE, {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: 'always',
    signDisplay,
  });
  return withTypographicMinus(formatter.format(toFormattable(fraction)));
}
