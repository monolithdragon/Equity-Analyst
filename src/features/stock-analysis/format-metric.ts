import type { MetricView } from '@/application/dto/stock-analysis-view-model';
import {
  currencyDecimals,
  formatCompact,
  formatMoney,
  formatNumber,
  formatPercent,
} from '@/lib/format';

export interface FormatMetricOptions {
  /** Nagy pénzösszeg rövidítve (pl. „1,23 Mrd EUR”) – táblázatokban és kártyákon. */
  readonly compact?: boolean;
  /** Előjel mindig (változásoknál). */
  readonly signed?: boolean;
  /** A pénznem elhagyása (táblázatban a felirat adja meg). */
  readonly omitCurrency?: boolean;
}

/**
 * Egy mutató értékének magyar formázása a mértékegysége szerint. Csak formáz – a számot a view model adja.
 * Hiányzó vagy nem értelmezhető értéknél `null` (a megjelenítést a `ValueWithStatus` végzi).
 */
export function formatMetricValue(
  metric: MetricView,
  options: FormatMetricOptions = {},
): string | null {
  const { value, currency } = metric;
  if (value === null) return null;
  const signDisplay = options.signed ? 'exceptZero' : 'auto';
  switch (metric.unit) {
    case 'money':
      if (currency === null || options.omitCurrency) {
        return options.compact ? formatCompact(value) : formatNumber(value);
      }
      return options.compact ? `${formatCompact(value)} ${currency}` : formatMoney(value, currency);
    case 'money_per_share':
      if (currency === null || options.omitCurrency) {
        return formatNumber(value, { decimals: currency ? currencyDecimals(currency) : 2 });
      }
      return formatMoney(value, currency);
    case 'ratio':
      return formatPercent(value, { signDisplay });
    case 'multiple':
      return `${formatNumber(value, { decimals: 1, signDisplay })}×`;
    case 'percentage_points':
      return `${formatNumber(value, { signDisplay })} százalékpont`;
    case 'shares':
      return options.compact ? formatCompact(value) : formatNumber(value, { decimals: 0 });
    default:
      return formatNumber(value, { signDisplay });
  }
}
