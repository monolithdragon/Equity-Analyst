import 'server-only';
import type { Clock } from '@/application/ports/clock';
import type { InstrumentSearchProvider } from '@/application/ports/instrument-search-provider';
import type { MarketDataProvider } from '@/application/ports/market-data-provider';
import type { ProviderError } from '@/application/ports/provider-result';
import type { Provenance } from '@/domain/shared/data-point';
import { isIsoDate } from '@/domain/shared/period';
import { fetchJson as defaultFetchJson } from '@/infrastructure/http/fetch-json';
import { toCurrencyCode } from '@/infrastructure/providers/shared/currency-input';
import {
  providerError,
  providerErrorFromFetch,
} from '@/infrastructure/providers/shared/provider-errors';
import {
  classifyTdError,
  fromProviderSymbol,
  normalizeTdBars,
  normalizeTdSearch,
  tdDecimal,
} from './normalize';
import { ErrorBodySchema, QuoteSchema, SymbolSearchSchema, TimeSeriesSchema } from './schemas';

const PROVIDER_ID = 'twelve_data';
export const TWELVE_DATA_BASE_URL = 'https://api.twelvedata.com';
const MAX_QUERY_LENGTH = 64;
const SEARCH_OUTPUT_SIZE = 30;
/** A Twelve Data egy kérésben legfeljebb 5000 pontot ad. */
const MAX_OUTPUT_SIZE = 5000;

export interface TwelveDataDependencies {
  /** TWELVE_DATA_API_KEY; üresen minden hívás `UNSUPPORTED`. */
  readonly apiKey: string;
  readonly clock: Clock;
  /** Twelve Data `mic_code` → belső MIC (`provider_exchange_codes`, `twelve_data` sorai). */
  readonly exchangeCodes: ReadonlyMap<string, string>;
  readonly fetchJson?: typeof defaultFetchJson;
  readonly baseUrl?: string;
}

export type TwelveDataProvider = InstrumentSearchProvider &
  Omit<MarketDataProvider, 'getDividends'>;

type Fetched = { ok: true; json: unknown; status: number } | { ok: false; error: ProviderError };
const fail = (error: ProviderError): { ok: false; error: ProviderError } => ({ ok: false, error });
const unsupported = (message: string) => fail(providerError(PROVIDER_ID, 'UNSUPPORTED', message));
const invalid = (message: string, status?: number) =>
  fail(providerError(PROVIDER_ID, 'INVALID_RESPONSE', message, status));
const notFound = (message: string) => fail(providerError(PROVIDER_ID, 'NOT_FOUND', message));

/**
 * Twelve Data Basic (B minőség; ADR-0006): globális keresés MIC-kel és pénznemmel; árfolyam és napi idősor
 * csak USA-jegyzésre (máshol a csomag-korlát `UNSUPPORTED` vagy `NOT_FOUND`). Csak napi idősor.
 */
export function createTwelveDataProvider(deps: TwelveDataDependencies): TwelveDataProvider {
  const fetchJson = deps.fetchJson ?? defaultFetchJson;
  const baseUrl = deps.baseUrl ?? TWELVE_DATA_BASE_URL;

  async function get(
    path: string,
    params: Readonly<Record<string, string | undefined>>,
    signal?: AbortSignal,
  ): Promise<Fetched> {
    if (deps.apiKey.trim().length === 0) return unsupported('TWELVE_DATA_API_KEY is not set');
    const url = new URL(`${baseUrl}/${path}`);
    for (const [name, value] of Object.entries(params)) {
      if (value !== undefined) url.searchParams.set(name, value);
    }
    url.searchParams.set('apikey', deps.apiKey);
    const response = await fetchJson(url, { signal });
    if (!response.ok)
      return fail(providerErrorFromFetch(PROVIDER_ID, response.error, response.status));
    const errorBody = ErrorBodySchema.safeParse(response.json);
    if (errorBody.success) {
      const { code, message } = errorBody.data;
      return fail(
        providerError(
          PROVIDER_ID,
          classifyTdError(code, message),
          `twelve data error ${code}`,
          response.status,
        ),
      );
    }
    return { ok: true, json: response.json, status: response.status };
  }

  function provenance(sourceRef: string, delay: Provenance['delay'], asOf?: string): Provenance {
    return {
      providerId: PROVIDER_ID,
      sourceRef: `twelve_data:${sourceRef}`,
      fetchedAt: deps.clock.now().toISOString(),
      ...(asOf ? { asOf } : {}),
      delay,
      quality: 'B',
    };
  }

  /**
   * Szolgáltatói szimbólum → kérésparaméterek. `SAP:XETR` → symbol + mic_code; mic nélkül (USA, pl. `AAPL`)
   * csak a symbol megy – a Twelve Data az elsődleges USA-jegyzést adja (a belső XNAS ≠ a TD XNGS szegmens-MIC-je).
   */
  function listingParams(providerSymbol: string): { symbol: string; mic_code?: string } | null {
    const trimmed = providerSymbol.trim();
    if (trimmed.length === 0) return null;
    const parsed = fromProviderSymbol(trimmed);
    if (parsed) return { symbol: parsed.symbol, mic_code: parsed.micCode };
    return trimmed.includes(':') ? null : { symbol: trimmed };
  }

  return {
    id: PROVIDER_ID,

    async search(text, signal) {
      const query = text.trim();
      if (query.length === 0 || query.length > MAX_QUERY_LENGTH)
        return unsupported('query must be 1-64 characters');
      const response = await get(
        'symbol_search',
        { symbol: query, outputsize: String(SEARCH_OUTPUT_SIZE) },
        signal,
      );
      if (!response.ok) return response;
      const parsed = SymbolSearchSchema.safeParse(response.json);
      if (!parsed.success) return invalid('symbol_search does not match schema', response.status);
      const candidates = normalizeTdSearch(parsed.data.data, deps.exchangeCodes);
      if (candidates.length === 0) return notFound('no supported listing');
      return { ok: true, data: candidates, provenance: provenance('symbol_search', 'periodic') };
    },

    async getLatestQuote(listing) {
      const params = listingParams(listing.providerSymbol);
      if (!params) return unsupported('invalid provider symbol');
      const response = await get('quote', params);
      if (!response.ok) return response;
      const parsed = QuoteSchema.safeParse(response.json);
      if (!parsed.success) return invalid('quote does not match schema', response.status);
      const quote = parsed.data;
      if (
        quote.symbol !== params.symbol ||
        (params.mic_code !== undefined && quote.mic_code !== params.mic_code)
      )
        return invalid('quote for another listing', response.status);
      // A pénznemnek egyeznie kell a jegyzésével (pl. ne kerüljön pennys ár fontos jegyzésre).
      if (toCurrencyCode(quote.currency) !== listing.tradingCurrency)
        return invalid('quote currency differs from the listing', response.status);
      const price = tdDecimal(quote.close);
      if (!price || price.isNegative() || !isIsoDate(quote.datetime))
        return invalid('quote has no valid price/date', response.status);
      const quoteTime = quote.last_quote_at
        ? new Date(quote.last_quote_at * 1000).toISOString()
        : `${quote.datetime}T00:00:00.000Z`;
      return {
        ok: true,
        data: {
          price,
          previousClose: tdDecimal(quote.previous_close),
          currency: listing.tradingCurrency,
          quoteTime,
          // Basic csomag; a pontos késleltetés ELLENŐRIZENDŐ.
          delay: 'delayed',
        },
        provenance: provenance('quote', 'delayed', quote.datetime),
      };
    },

    async getHistoricalPrices(listing, range) {
      if (range.interval !== '1d') return unsupported('only daily prices from Twelve Data');
      if (!isIsoDate(range.from) || !isIsoDate(range.to) || range.from > range.to)
        return unsupported('invalid date range');
      const params = listingParams(listing.providerSymbol);
      if (!params) return unsupported('invalid provider symbol');
      const response = await get('time_series', {
        ...params,
        interval: '1day',
        start_date: range.from,
        end_date: range.to,
        outputsize: String(MAX_OUTPUT_SIZE),
      });
      if (!response.ok) return response;
      const parsed = TimeSeriesSchema.safeParse(response.json);
      if (!parsed.success) return invalid('time_series does not match schema', response.status);
      if (toCurrencyCode(parsed.data.meta.currency) !== listing.tradingCurrency) {
        return invalid('series currency differs from the listing', response.status);
      }
      const bars = normalizeTdBars(parsed.data.values, range);
      if (bars.length === 0) return notFound('no price in the requested range');
      return {
        ok: true,
        data: bars,
        provenance: provenance('time_series', 'end_of_day', bars.at(-1)?.date),
      };
    },
  };
}
