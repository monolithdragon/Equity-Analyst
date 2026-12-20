import type { FxRate } from '@/application/ports/currency-exchange-provider';
import type { ProviderErrorCode } from '@/application/ports/provider-result';
import { type CurrencyCode, currencyCode } from '@/domain/shared/currency';
import { dec } from '@/domain/shared/decimal';
import { type IsoDate, isIsoDate } from '@/domain/shared/period';
import { toDecimalInput } from '@/infrastructure/providers/shared/decimal-input';
import type { FrankfurterRate } from './schemas';

export interface RatesExpectation {
  readonly base: CurrencyCode;
  readonly quotes: readonly CurrencyCode[];
  /** Ennél későbbi árfolyamdátum hibás válasz (a kért nap, vagy kérés nélkül a mai UTC-nap). */
  readonly latestAllowedDate: IsoDate;
}

export type NormalizeRatesResult =
  | { readonly ok: true; readonly rates: FxRate[] }
  | { readonly ok: false; readonly code: ProviderErrorCode; readonly message: string };

const invalid = (message: string): NormalizeRatesResult => ({
  ok: false,
  code: 'INVALID_RESPONSE',
  message,
});

/**
 * Validált Frankfurter-sorok → belső `FxRate`-ek. Az árfolyam pontos decimális szövegen át lesz `Dec`.
 * Szigorú: más bázis, nem kért pénznem, duplikátum, jövőbeli dátum vagy nem pozitív árfolyam → INVALID_RESPONSE.
 * Üres válasz (nem közölt pénznem, a forrás kezdete előtti nap) → NOT_FOUND. A részleges válasz megengedett:
 * a ki nem adott pénznemek egyszerűen hiányoznak (a hívó dönt róluk).
 */
export function normalizeRates(
  rows: readonly FrankfurterRate[],
  expectation: RatesExpectation,
): NormalizeRatesResult {
  if (rows.length === 0) {
    return { ok: false, code: 'NOT_FOUND', message: 'no rate for the requested currencies/date' };
  }

  const requested = new Set<string>(expectation.quotes);
  const seen = new Set<string>();
  const rates: FxRate[] = [];

  for (const row of rows) {
    if (row.base !== expectation.base) return invalid(`unexpected base ${row.base}`);
    if (!requested.has(row.quote)) return invalid(`unexpected quote ${row.quote}`);
    if (seen.has(row.quote)) return invalid(`duplicate quote ${row.quote}`);
    if (!isIsoDate(row.date)) return invalid(`invalid date ${row.date}`);
    if (row.date > expectation.latestAllowedDate)
      return invalid(`rate date ${row.date} is in the future`);

    const rateText = toDecimalInput(row.rate);
    if (rateText === null) return invalid(`invalid rate for ${row.quote}`);
    const rate = dec(rateText);
    if (!rate.isPositive() || rate.isZero()) return invalid(`non-positive rate for ${row.quote}`);

    seen.add(row.quote);
    rates.push({
      base: expectation.base,
      quote: currencyCode(row.quote),
      rateDate: row.date,
      rate,
    });
  }

  return { ok: true, rates };
}
