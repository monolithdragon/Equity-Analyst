import 'server-only';
import type { Clock } from '@/application/ports/clock';
import type { EtfDataProvider, EtfHoldingsSnapshot } from '@/application/ports/etf-data-provider';
import type {
  FinancialStatementsProvider,
  NormalizedStatements,
} from '@/application/ports/financial-statements-provider';
import type { InstrumentSearchProvider } from '@/application/ports/instrument-search-provider';
import type {
  DividendEvent,
  SplitEvent,
  MarketDataProvider,
  PriceRange,
} from '@/application/ports/market-data-provider';
import type { ProviderListingRef } from '@/application/ports/provider-refs';
import type { ProviderError, ProviderResult } from '@/application/ports/provider-result';
import type { Provenance } from '@/domain/shared/data-point';
import { isIsoDate } from '@/domain/shared/period';
import { fetchJson as defaultFetchJson } from '@/infrastructure/http/fetch-json';
import {
  providerError,
  providerErrorFromFetch,
} from '@/infrastructure/providers/shared/provider-errors';
import { ALPHA_VANTAGE_BASE_URL, buildQueryUrl, createThrottle } from './client';
import {
  classifyMessage,
  normalizeBars,
  normalizeDividends,
  normalizeSplits,
  normalizeEtfHoldings,
  normalizeEtfProfile,
  normalizeQuote,
  normalizeSearch,
} from './normalize';
import {
  BarsSchema,
  DividendsSchema,
  SplitsSchema,
  EtfProfileSchema,
  GlobalQuoteSchema,
  MessageResponseSchema,
  QuoteFieldsSchema,
  SeriesSchema,
  StatementReportsSchema,
  SymbolSearchSchema,
} from './schemas';
import { type AvStatementFunction, normalizeAvStatements } from './statements';

const PROVIDER_ID = 'alpha_vantage';
const MAX_QUERY_LENGTH = 64;
const MAX_STATEMENT_LIMIT = 40;

const SERIES: Readonly<Record<PriceRange['interval'], { fn: string; key: string }>> = {
  '1d': { fn: 'TIME_SERIES_DAILY', key: 'Time Series (Daily)' },
  '1wk': { fn: 'TIME_SERIES_WEEKLY', key: 'Weekly Time Series' },
  '1mo': { fn: 'TIME_SERIES_MONTHLY', key: 'Monthly Time Series' },
};

export interface AlphaVantageDependencies {
  /** ALPHA_VANTAGE_API_KEY; üresen minden hívás `UNSUPPORTED`. */
  readonly apiKey: string;
  readonly clock: Clock;
  /** Utótag → MIC (`provider_exchange_codes`, `alpha_vantage` sorai). */
  readonly exchangeCodes: ReadonlyMap<string, string>;
  readonly fetchJson?: typeof defaultFetchJson;
  readonly baseUrl?: string;
  /** A kérésfékező időforrása és várakozása (tesztben cserélhető). */
  readonly now?: () => number;
  readonly sleep?: (ms: number) => Promise<void>;
}

export type AlphaVantageProvider = InstrumentSearchProvider &
  MarketDataProvider &
  FinancialStatementsProvider &
  EtfDataProvider & {
    getDividends(listing: ProviderListingRef): Promise<ProviderResult<DividendEvent[]>>;
    getSplits(listing: ProviderListingRef): Promise<ProviderResult<SplitEvent[]>>;
    getHoldings(listing: ProviderListingRef): Promise<ProviderResult<EtfHoldingsSnapshot>>;
  };

type Queried = { ok: true; json: unknown; status: number } | { ok: false; error: ProviderError };

const fail = (error: ProviderError): { ok: false; error: ProviderError } => ({ ok: false, error });
const unsupported = (message: string) => fail(providerError(PROVIDER_ID, 'UNSUPPORTED', message));
const invalid = (message: string, status?: number) =>
  fail(providerError(PROVIDER_ID, 'INVALID_RESPONSE', message, status));
const notFound = (message: string) => fail(providerError(PROVIDER_ID, 'NOT_FOUND', message));

/**
 * Alpha Vantage (B minőség; ADR-0006): globális keresés, nem USA-árfolyam (napi 100 pont + heti/havi teljes
 * idősor), kimutatások, osztalék, USA-ETF profil. Napi 25 kérés, ≤ 1 kérés/s → példányszintű kérésfékező.
 * A HTTP 200-zal érkező `Information` / `Note` üzenet `RATE_LIMITED`, az `Error Message` `NOT_FOUND`.
 */
export function createAlphaVantageProvider(deps: AlphaVantageDependencies): AlphaVantageProvider {
  const fetchJson = deps.fetchJson ?? defaultFetchJson;
  const baseUrl = deps.baseUrl ?? ALPHA_VANTAGE_BASE_URL;
  const throttle = createThrottle(
    deps.now ?? (() => performance.now()),
    deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))),
  );

  async function query(
    params: Readonly<Record<string, string>>,
    signal?: AbortSignal,
  ): Promise<Queried> {
    if (deps.apiKey.trim().length === 0) return unsupported('ALPHA_VANTAGE_API_KEY is not set');
    await throttle.wait();
    const response = await fetchJson(buildQueryUrl(params, deps.apiKey, baseUrl), { signal });
    if (!response.ok)
      return fail(providerErrorFromFetch(PROVIDER_ID, response.error, response.status));

    const message = MessageResponseSchema.safeParse(response.json);
    if (message.success) {
      const [kind, text] =
        'Information' in message.data
          ? (['information', message.data.Information] as const)
          : 'Note' in message.data
            ? (['note', message.data.Note] as const)
            : (['error', message.data['Error Message']] as const);
      return fail(
        providerError(
          PROVIDER_ID,
          classifyMessage({ kind, text }),
          `${kind}: ${text.slice(0, 160)}`,
          response.status,
        ),
      );
    }
    return { ok: true, json: response.json, status: response.status };
  }

  function provenance(fn: string, asOf?: string): Provenance {
    return {
      providerId: PROVIDER_ID,
      sourceRef: `alpha_vantage:${fn}`,
      fetchedAt: deps.clock.now().toISOString(),
      ...(asOf ? { asOf } : {}),
      delay: fn === 'GLOBAL_QUOTE' || fn.startsWith('TIME_SERIES') ? 'end_of_day' : 'periodic',
      quality: 'B',
    };
  }

  return {
    id: PROVIDER_ID,

    async search(text, signal) {
      const keywords = text.trim();
      if (keywords.length === 0 || keywords.length > MAX_QUERY_LENGTH)
        return unsupported('query must be 1-64 characters');
      const result = await query({ function: 'SYMBOL_SEARCH', keywords }, signal);
      if (!result.ok) return result;
      const parsed = SymbolSearchSchema.safeParse(result.json);
      if (!parsed.success) return invalid('SYMBOL_SEARCH does not match schema', result.status);
      const candidates = normalizeSearch(parsed.data.bestMatches, deps.exchangeCodes);
      if (candidates.length === 0) return notFound('no supported match');
      return { ok: true, data: candidates, provenance: provenance('SYMBOL_SEARCH') };
    },

    async getLatestQuote(listing) {
      const result = await query({ function: 'GLOBAL_QUOTE', symbol: listing.providerSymbol });
      if (!result.ok) return result;
      const parsed = GlobalQuoteSchema.safeParse(result.json);
      if (!parsed.success) return invalid('GLOBAL_QUOTE does not match schema', result.status);
      const fields = parsed.data['Global Quote'];
      if (Object.keys(fields).length === 0) return notFound('empty Global Quote (unknown listing)');
      const raw = QuoteFieldsSchema.safeParse(fields);
      if (!raw.success) return invalid('GLOBAL_QUOTE fields do not match schema', result.status);
      if (raw.data['01. symbol'].toUpperCase() !== listing.providerSymbol.toUpperCase()) {
        return invalid('GLOBAL_QUOTE returned another symbol', result.status);
      }
      const quote = normalizeQuote(raw.data, listing.tradingCurrency);
      if (!quote) return invalid('GLOBAL_QUOTE has no valid price/date', result.status);
      return {
        ok: true,
        data: quote,
        provenance: provenance('GLOBAL_QUOTE', quote.quoteTime.slice(0, 10)),
      };
    },

    async getHistoricalPrices(listing, range) {
      if (!isIsoDate(range.from) || !isIsoDate(range.to) || range.from > range.to)
        return unsupported('invalid date range');
      const series = SERIES[range.interval];
      const result = await query({ function: series.fn, symbol: listing.providerSymbol });
      if (!result.ok) return result;
      const container = SeriesSchema.safeParse(result.json);
      const bars = container.success ? BarsSchema.safeParse(container.data[series.key]) : null;
      if (!bars?.success) return invalid(`${series.fn} does not match schema`, result.status);
      const normalized = normalizeBars(bars.data, range);
      if (normalized.length === 0) return notFound('no price in the requested range');
      return {
        ok: true,
        data: normalized,
        provenance: provenance(series.fn, normalized.at(-1)?.date),
      };
    },

    async getDividends(listing) {
      const result = await query({ function: 'DIVIDENDS', symbol: listing.providerSymbol });
      if (!result.ok) return result;
      const parsed = DividendsSchema.safeParse(result.json);
      if (!parsed.success) return invalid('DIVIDENDS does not match schema', result.status);
      const events = normalizeDividends(parsed.data.data, listing.tradingCurrency);
      if (events.length === 0) return notFound('no dividend');
      return { ok: true, data: events, provenance: provenance('DIVIDENDS', events[0]?.exDate) };
    },

    /** Felosztástörténet. Az üres lista érvényes eredmény („nincs felosztás”), nem `NOT_FOUND`. */
    async getSplits(listing) {
      const result = await query({ function: 'SPLITS', symbol: listing.providerSymbol });
      if (!result.ok) return result;
      const parsed = SplitsSchema.safeParse(result.json);
      if (!parsed.success) return invalid('SPLITS does not match schema', result.status);
      const events = normalizeSplits(parsed.data.data);
      return {
        ok: true,
        data: events,
        provenance: provenance('SPLITS', events.at(-1)?.effectiveDate),
      };
    },

    async getEtfProfile(listing) {
      const result = await query({ function: 'ETF_PROFILE', symbol: listing.providerSymbol });
      if (!result.ok) return result;
      const parsed = EtfProfileSchema.safeParse(result.json);
      if (!parsed.success) return invalid('ETF_PROFILE does not match schema', result.status);
      return {
        ok: true,
        data: normalizeEtfProfile(parsed.data),
        provenance: provenance('ETF_PROFILE', parsed.data.last_updated.slice(0, 10)),
      };
    },

    async getHoldings(listing) {
      const result = await query({ function: 'ETF_PROFILE', symbol: listing.providerSymbol });
      if (!result.ok) return result;
      const parsed = EtfProfileSchema.safeParse(result.json);
      if (!parsed.success) return invalid('ETF_PROFILE does not match schema', result.status);
      const snapshot = normalizeEtfHoldings(parsed.data);
      if (!snapshot) return notFound('no holdings');
      return { ok: true, data: snapshot, provenance: provenance('ETF_PROFILE', snapshot.asOfDate) };
    },

    async getStatements(instrument, request): Promise<ProviderResult<NormalizedStatements>> {
      const symbol = instrument.identifier.trim();
      if (instrument.identifierType !== 'SYMBOL' || symbol.length === 0)
        return unsupported('a symbol is required');
      const periodTypes = request.periodTypes.filter((type) => type === 'FY' || type === 'Q');
      if (
        periodTypes.length === 0 ||
        !Number.isInteger(request.limit) ||
        request.limit < 1 ||
        request.limit > MAX_STATEMENT_LIMIT
      ) {
        return unsupported('only FY/Q periods with limit 1-40');
      }

      // 3 kérés: az eredménykimutatás kötelező; a mérleg és a cash flow „ha sikerül”.
      const reports: Partial<
        Record<AvStatementFunction, ReturnType<typeof StatementReportsSchema.parse>>
      > = {};
      for (const fn of ['INCOME_STATEMENT', 'BALANCE_SHEET', 'CASH_FLOW'] as const) {
        const result = await query({ function: fn, symbol });
        if (!result.ok) {
          if (fn === 'INCOME_STATEMENT') return result;
          // Kvótánál nem pazaroljuk a maradék keretet.
          if (result.error.code === 'RATE_LIMITED') break;
          continue;
        }
        const parsed = StatementReportsSchema.safeParse(result.json);
        if (parsed.success) reports[fn] = parsed.data;
        else if (fn === 'INCOME_STATEMENT')
          return invalid('INCOME_STATEMENT does not match schema', result.status);
      }

      const periods = normalizeAvStatements(reports, { periodTypes, limit: request.limit }, symbol);
      if (periods.length === 0) return notFound('no statement period of the requested types');
      return {
        ok: true,
        data: { periods },
        provenance: provenance('INCOME_STATEMENT', periods[0]?.period.endDate),
      };
    },
  };
}
