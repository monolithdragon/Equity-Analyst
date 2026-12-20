import type { MetricView } from '@/application/dto/stock-analysis-view-model';
import type { StoredQuote } from '@/application/ports/repositories';
import { periodReturn } from '@/domain/formulas/general/returns';
import type { CalcResult } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { money } from '@/domain/shared/money';
import { metricFromCalc, reportedMetric } from './metric-view';

/**
 * Az árfolyam, az előző záróár és a napi változás (X-11) egy tárolt jegyzésárból – a fejléc (T-07-02) és a
 * részvénylista (T-07-12) közös számítása. Ár nélkül mindhárom hiányzó adat (nem 0).
 */
export function quoteMetrics(
  quote: StoredQuote | null,
  fallbackCurrency: string | null,
): {
  readonly price: MetricView;
  readonly previousClose: MetricView;
  readonly dailyChange: MetricView;
} {
  const provenance = quote
    ? {
        providerId: quote.provenance.providerId,
        sourceRef: quote.provenance.sourceRef ?? null,
        fetchedAt: quote.provenance.fetchedAt,
        asOf: quote.quote.quoteTime,
        quality: quote.provenance.quality,
        delay: quote.quote.delay,
        lineSource: null,
      }
    : null;
  const price = quote ? money(quote.quote.price, quote.quote.currency) : null;
  const previousClose =
    quote?.quote.previousClose != null
      ? money(quote.quote.previousClose, quote.quote.currency)
      : null;
  const change = periodReturn(previousClose?.amount ?? null, price?.amount ?? null);
  const dailyChange: CalcResult<Dec> = change.ok
    ? { ...change, value: change.value.cumulative }
    : change;
  const meta = (id: string, labelHu: string) => ({
    id,
    labelHu,
    provenance,
    currency: quote?.quote.currency ?? fallbackCurrency,
  });
  return {
    price: reportedMetric(price, 'money_per_share', meta('price', 'Árfolyam')),
    previousClose: reportedMetric(
      previousClose,
      'money_per_share',
      meta('previous_close', 'Előző záróár'),
    ),
    dailyChange: metricFromCalc(dailyChange, meta('daily_change', 'Napi változás')),
  };
}
