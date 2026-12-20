import type { IsoDate } from '@/domain/shared/period';

export const FRANKFURTER_BASE_URL = 'https://api.frankfurter.dev/v2';

/**
 * A Frankfurter „szolgáltatója” (jegybank). Megadása KÖTELEZŐ: nélküle az API több jegybank árfolyamát
 * keveri (T-06-01, ADR-0006). ECB: EUR-bázisú referenciaárfolyam; MNB: HUF-bázisú hivatalos árfolyam.
 */
export type FrankfurterSource = 'ECB' | 'MNB';

export interface RatesQuery {
  readonly base: string;
  readonly quotes: readonly string[];
  readonly source: FrankfurterSource;
  /** Adott nap; ha banki szünnap, az API az előző banki napot adja. Hiányában a legfrissebb. */
  readonly date?: IsoDate;
}

/** `GET /v2/rates?base=…&quotes=…&providers=…[&date=…]` URL-je (kulcs nem kell). */
export function buildRatesUrl(query: RatesQuery, baseUrl: string = FRANKFURTER_BASE_URL): URL {
  const url = new URL(`${baseUrl}/rates`);
  url.searchParams.set('base', query.base);
  url.searchParams.set('quotes', query.quotes.join(','));
  url.searchParams.set('providers', query.source);
  if (query.date) url.searchParams.set('date', query.date);
  return url;
}
