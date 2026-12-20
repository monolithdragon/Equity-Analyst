import 'server-only';
import type { Clock } from '@/application/ports/clock';
import type {
  FinancialStatementsProvider,
  NormalizedStatementPeriod,
} from '@/application/ports/financial-statements-provider';
import type { InstrumentSearchProvider } from '@/application/ports/instrument-search-provider';
import type { DividendEvent, MarketDataProvider } from '@/application/ports/market-data-provider';
import type { ProviderListingRef } from '@/application/ports/provider-refs';
import type { ProviderError, ProviderResult } from '@/application/ports/provider-result';
import type { Provenance } from '@/domain/shared/data-point';
import { isIsoDate } from '@/domain/shared/period';
import {
  type FetchJsonResult,
  fetchJson as defaultFetchJson,
} from '@/infrastructure/http/fetch-json';
import {
  providerError,
  providerErrorFromFetch,
} from '@/infrastructure/providers/shared/provider-errors';
import {
  FMP_STATEMENT_FIELDS,
  type FmpStatementKind,
  fmpDecimal,
  normalizeFmpBars,
  normalizeFmpDividends,
  normalizeFmpStatements,
  normalizeFmpSearch,
} from './normalize';
import {
  DividendsSchema,
  EodSchema,
  ErrorMessageSchema,
  QuoteSchema,
  type FmpSearchResult,
  SearchResultSchema,
  StatementRowsSchema,
  type FmpStatementRow,
} from './schemas';

const PROVIDER_ID = 'fmp';
export const FMP_BASE_URL = 'https://financialmodelingprep.com/stable';
const HTTP_PAYMENT_REQUIRED = 402;
const MAX_QUERY_LENGTH = 64;
const MAX_STATEMENT_LIMIT = 40;

export interface FmpDependencies {
  /** FMP_API_KEY; üresen minden hívás `UNSUPPORTED`. */
  readonly apiKey: string;
  readonly clock: Clock;
  /** FMP `exchange` → MIC (`provider_exchange_codes`, `fmp` sorai). */
  readonly exchangeCodes: ReadonlyMap<string, string>;
  readonly fetchJson?: typeof defaultFetchJson;
  readonly baseUrl?: string;
}

export type FmpProvider = InstrumentSearchProvider &
  MarketDataProvider &
  FinancialStatementsProvider & {
    getDividends(listing: ProviderListingRef): Promise<ProviderResult<DividendEvent[]>>;
  };

type Fetched = { ok: true; json: unknown; status: number } | { ok: false; error: ProviderError };
const fail = (error: ProviderError): { ok: false; error: ProviderError } => ({ ok: false, error });
const unsupported = (message: string) => fail(providerError(PROVIDER_ID, 'UNSUPPORTED', message));
const invalid = (message: string, status?: number) =>
  fail(providerError(PROVIDER_ID, 'INVALID_RESPONSE', message, status));
const notFound = (message: string) => fail(providerError(PROVIDER_ID, 'NOT_FOUND', message));

/** HTTP 402: az ingyenes keret nem fedi a szimbólumot / végpontot (pl. `SAP.DE`, ETF-végpontok) → `UNSUPPORTED`. */
function mapHttpError(response: Extract<FetchJsonResult, { ok: false }>): ProviderError {
  if (response.status === HTTP_PAYMENT_REQUIRED) {
    return providerError(
      PROVIDER_ID,
      'UNSUPPORTED',
      'not available on the free FMP plan',
      HTTP_PAYMENT_REQUIRED,
    );
  }
  return providerErrorFromFetch(PROVIDER_ID, response.error, response.status);
}

/**
 * Financial Modeling Prep (B minőség; ADR-0006): USA-árfolyam (napvégi ár, ~5 év napi idősor), osztalék,
 * eredménykimutatás, globális keresés (2 kérés: szimbólum és név szerint). Csak napi idősor (a heti/havi az
 * Alpha Vantage-é, hogy a dátumkonvenció egységes maradjon).
 */
export function createFmpProvider(deps: FmpDependencies): FmpProvider {
  const fetchJson = deps.fetchJson ?? defaultFetchJson;
  const baseUrl = deps.baseUrl ?? FMP_BASE_URL;

  async function get(
    path: string,
    params: Readonly<Record<string, string>>,
    signal?: AbortSignal,
  ): Promise<Fetched> {
    if (deps.apiKey.trim().length === 0) return unsupported('FMP_API_KEY is not set');
    const url = new URL(`${baseUrl}/${path}`);
    for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
    // A kulcs csak lekérdezési paraméterként fogadott; a fetchJson naplója a lekérdezési részt nem írja ki.
    url.searchParams.set('apikey', deps.apiKey);
    const response = await fetchJson(url, { signal });
    if (!response.ok) return fail(mapHttpError(response));
    if (ErrorMessageSchema.safeParse(response.json).success) {
      return fail(
        providerError(
          PROVIDER_ID,
          'UPSTREAM_ERROR',
          'FMP returned an error message',
          response.status,
        ),
      );
    }
    return { ok: true, json: response.json, status: response.status };
  }

  function provenance(sourceRef: string, delay: Provenance['delay'], asOf?: string): Provenance {
    return {
      providerId: PROVIDER_ID,
      sourceRef: `fmp:${sourceRef}`,
      fetchedAt: deps.clock.now().toISOString(),
      ...(asOf ? { asOf } : {}),
      delay,
      quality: 'B',
    };
  }

  return {
    id: PROVIDER_ID,

    async search(text, signal) {
      const query = text.trim();
      if (query.length === 0 || query.length > MAX_QUERY_LENGTH)
        return unsupported('query must be 1-64 characters');
      const results: FmpSearchResult[] = [];
      for (const path of ['search-symbol', 'search-name']) {
        const response = await get(path, { query }, signal);
        if (!response.ok) {
          if (results.length === 0 && path === 'search-name') return response;
          continue;
        }
        const parsed = SearchResultSchema.safeParse(response.json);
        if (parsed.success) results.push(...parsed.data);
      }
      const candidates = normalizeFmpSearch(results, deps.exchangeCodes);
      if (candidates.length === 0) return notFound('no supported listing');
      return { ok: true, data: candidates, provenance: provenance('search', 'periodic') };
    },

    async getLatestQuote(listing) {
      const response = await get('quote', { symbol: listing.providerSymbol });
      if (!response.ok) return response;
      const parsed = QuoteSchema.safeParse(response.json);
      if (!parsed.success) return invalid('quote does not match schema', response.status);
      const row = parsed.data[0];
      if (!row) return notFound('empty quote');
      if (row.symbol.toUpperCase() !== listing.providerSymbol.toUpperCase())
        return invalid('quote for another symbol', response.status);
      const price = fmpDecimal(row.price);
      if (!price || price.isNegative()) return invalid('quote has no valid price', response.status);
      const quoteTime = new Date(row.timestamp * 1000).toISOString();
      return {
        ok: true,
        data: {
          price,
          previousClose: fmpDecimal(row.previousClose),
          currency: listing.tradingCurrency,
          quoteTime,
          // Az ingyenes keret késleltetett adatot ad (pontos késleltetés: ELLENŐRIZENDŐ).
          delay: 'delayed',
        },
        provenance: provenance('quote', 'delayed', quoteTime.slice(0, 10)),
      };
    },

    async getHistoricalPrices(listing, range) {
      if (range.interval !== '1d') return unsupported('only daily prices from FMP');
      if (!isIsoDate(range.from) || !isIsoDate(range.to) || range.from > range.to)
        return unsupported('invalid date range');
      const response = await get('historical-price-eod/full', {
        symbol: listing.providerSymbol,
        from: range.from,
        to: range.to,
      });
      if (!response.ok) return response;
      const parsed = EodSchema.safeParse(response.json);
      if (!parsed.success)
        return invalid('historical-price-eod does not match schema', response.status);
      const bars = normalizeFmpBars(parsed.data, range);
      if (bars.length === 0) return notFound('no price in the requested range');
      return {
        ok: true,
        data: bars,
        provenance: provenance('historical-price-eod', 'end_of_day', bars.at(-1)?.date),
      };
    },

    async getDividends(listing) {
      const response = await get('dividends', { symbol: listing.providerSymbol });
      if (!response.ok) return response;
      const parsed = DividendsSchema.safeParse(response.json);
      if (!parsed.success) return invalid('dividends do not match schema', response.status);
      const events = normalizeFmpDividends(parsed.data, listing.tradingCurrency);
      if (events.length === 0) return notFound('no dividend');
      return {
        ok: true,
        data: events,
        provenance: provenance('dividends', 'periodic', events[0]?.exDate),
      };
    },

    async getStatements(instrument, request) {
      const symbol = instrument.identifier.trim();
      if (instrument.identifierType !== 'SYMBOL' || symbol.length === 0)
        return unsupported('a symbol is required');
      const wanted = request.periodTypes.filter((type) => type === 'FY' || type === 'Q');
      if (
        wanted.length === 0 ||
        !Number.isInteger(request.limit) ||
        request.limit < 1 ||
        request.limit > MAX_STATEMENT_LIMIT
      ) {
        return unsupported('only FY/Q periods with limit 1-40');
      }

      const periods: NormalizedStatementPeriod[] = [];
      for (const type of wanted) {
        const params = {
          symbol,
          period: type === 'FY' ? 'annual' : 'quarter',
          limit: String(request.limit),
        };
        // Időszaktípusonként 3 kérés: az eredménykimutatás kötelező, a mérleg és a cash flow „ha sikerül”.
        const rows: Partial<Record<FmpStatementKind, FmpStatementRow[]>> = {};
        for (const kind of ['incomeStatement', 'balanceSheet', 'cashFlow'] as const) {
          const response = await get(FMP_STATEMENT_FIELDS[kind].endpoint, params);
          if (!response.ok) {
            if (kind !== 'incomeStatement') continue;
            // A negyedéves adat az ingyenes keretben korlátozott lehet; ilyenkor az éves még visszajöhet.
            if (wanted.length === 1 || type === 'FY') return response;
            break;
          }
          const parsed = StatementRowsSchema.safeParse(response.json);
          if (parsed.success) rows[kind] = parsed.data;
          else if (kind === 'incomeStatement') {
            return invalid('income-statement does not match schema', response.status);
          }
        }
        periods.push(
          ...normalizeFmpStatements(rows, symbol)
            .filter((p) => p.period.type === type)
            .slice(0, request.limit),
        );
      }

      periods.sort((a, b) => b.period.endDate.localeCompare(a.period.endDate));
      if (periods.length === 0) return notFound('no income statement period');
      return {
        ok: true,
        data: { periods },
        provenance: provenance('income-statement', 'periodic', periods[0]?.filedAt ?? undefined),
      };
    },
  };
}
