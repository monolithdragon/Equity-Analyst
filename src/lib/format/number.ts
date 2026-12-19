import { LOCALE } from './constants';
import { type NumericInput, toFormattable, withTypographicMinus } from './numeric-input';

export interface FormatNumberOptions {
  decimals?: number;
  signDisplay?: 'auto' | 'exceptZero' | 'never';
}

export function formatNumber(value: NumericInput, options: FormatNumberOptions = {}): string {
  const { decimals = 2, signDisplay = 'auto' } = options;
  const formatter = new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: 'always',
    signDisplay,
  });
  return withTypographicMinus(formatter.format(toFormattable(value)));
}
