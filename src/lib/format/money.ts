import { LOCALE } from './constants';
import { type NumericInput, toFormattable, withTypographicMinus } from './numeric-input';

/** Megjelenítési tizedesjegyek; ami nincs a listában, az 2 tizedest kap. */
const CURRENCY_DECIMALS: Readonly<Record<string, number>> = { HUF: 0, JPY: 0, KRW: 0 };

export function currencyDecimals(currency: string): number {
  return CURRENCY_DECIMALS[currency] ?? 2;
}

export function formatMoney(
  value: NumericInput,
  currency: string,
  options: { decimals?: number } = {},
): string {
  const code = currency.toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) {
    throw new RangeError(`Érvénytelen pénznemkód: "${currency}"`);
  }
  const decimals = options.decimals ?? currencyDecimals(code);
  const formatter = new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: code,
    currencyDisplay: code === 'HUF' ? 'symbol' : 'code',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: 'always',
  });
  return withTypographicMinus(formatter.format(toFormattable(value)));
}
