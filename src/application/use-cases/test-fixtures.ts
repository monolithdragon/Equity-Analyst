import { vi } from 'vitest';
import type { DataSources } from '@/application/ports/data-sources';
import type { NormalizedStatements } from '@/application/ports/financial-statements-provider';
import type { SplitEvent } from '@/application/ports/market-data-provider';
import type { ProviderErrorCode, ProviderResult } from '@/application/ports/provider-result';
import type {
  FxRateRepository,
  InstrumentIdentifier,
  InstrumentRepository,
  ListingRepository,
  MarketDataRepository,
  SplitRepository,
  NewListing,
  StatementRepository,
  StoredFxRate,
  StoredInstrument,
  StoredListing,
  StoredQuote,
} from '@/application/ports/repositories';
import type { Provenance } from '@/domain/shared/data-point';

/** Memóriabeli repository-k és hamis adatforrás a use case-ek unit tesztjeihez (a lefedettségből kimarad). */

export const provenance = (
  providerId: string,
  fetchedAt = '2026-12-20T10:00:00.000Z',
): Provenance => ({
  providerId,
  fetchedAt,
  delay: 'end_of_day',
  quality: 'B',
});

export const ok = <T>(data: T, providerId = 'fake'): ProviderResult<T> => ({
  ok: true,
  data,
  provenance: provenance(providerId),
});
export const fail = <T>(code: ProviderErrorCode, providerId = 'fake'): ProviderResult<T> => ({
  ok: false,
  error: { providerId, code },
});

const EXCHANGE_NAMES: Readonly<Record<string, string>> = {
  XNAS: 'Nasdaq',
  XNYS: 'New York Stock Exchange',
  XETR: 'Xetra (Deutsche Börse)',
  XBUD: 'Budapesti Értéktőzsde',
};

export function createMemoryRepositories() {
  let sequence = 0;
  const nextId = (prefix: string) => `${prefix}-${++sequence}`;
  const instrumentRows = new Map<string, Omit<StoredInstrument, 'identifiers'>>();
  const identifierRows: { instrumentId: string; identifier: InstrumentIdentifier }[] = [];
  const listingRows = new Map<
    string,
    NewListing & { id: string; providerSymbols: Record<string, string> }
  >();
  const quotes = new Map<string, StoredQuote>();
  const latestPriceDates = new Map<string, string>();
  const dividendsFetchedAt = new Map<string, string>();
  const statementsFetchedAt = new Map<string, string>();
  const fxRows: StoredFxRate[] = [];
  const savedStatements: { instrumentId: string; statements: NormalizedStatements }[] = [];
  const splitRows = new Map<string, { events: SplitEvent[]; fetchedAt: string }>();

  const storedListing = (
    row: NewListing & { id: string; providerSymbols: Record<string, string> },
  ): StoredListing => {
    const instrument = instrumentRows.get(row.instrumentId);
    return {
      id: row.id,
      instrumentId: row.instrumentId,
      instrumentName: instrument?.name ?? '?',
      instrumentType: instrument?.instrumentType ?? 'stock',
      exchangeMic: row.exchangeMic,
      exchangeName: EXCHANGE_NAMES[row.exchangeMic] ?? row.exchangeMic,
      symbol: row.symbol,
      tradingCurrency: row.tradingCurrency,
      figi: row.figi,
      isPrimary: row.isPrimary,
      providerSymbols: { ...row.providerSymbols },
    };
  };

  const instruments: InstrumentRepository = {
    findById: vi.fn(async (id: string) => {
      const row = instrumentRows.get(id);
      if (!row) return null;
      return {
        ...row,
        identifiers: identifierRows
          .filter((entry) => entry.instrumentId === id)
          .map((entry) => entry.identifier),
      };
    }),
    findIdByIdentifier: vi.fn(
      async (identifier: InstrumentIdentifier) =>
        identifierRows.find(
          (entry) =>
            entry.identifier.idType === identifier.idType &&
            entry.identifier.value === identifier.value,
        )?.instrumentId ?? null,
    ),
    create: vi.fn(async (instrument) => {
      const id = nextId('instrument');
      instrumentRows.set(id, {
        id,
        instrumentType: instrument.instrumentType,
        name: instrument.name,
        countryCode: instrument.countryCode,
      });
      return id;
    }),
    addIdentifiers: vi.fn(
      async (instrumentId: string, identifiers: readonly InstrumentIdentifier[]) => {
        for (const identifier of identifiers) {
          const exists = identifierRows.some(
            (entry) =>
              entry.identifier.idType === identifier.idType &&
              entry.identifier.value === identifier.value,
          );
          if (!exists) identifierRows.push({ instrumentId, identifier });
        }
      },
    ),
  };

  const listings: ListingRepository = {
    upsert: vi.fn(async (listing: NewListing) => {
      const existing = [...listingRows.values()].find(
        (row) => row.exchangeMic === listing.exchangeMic && row.symbol === listing.symbol,
      );
      const id = existing?.id ?? nextId('listing');
      listingRows.set(id, { ...listing, id, providerSymbols: existing?.providerSymbols ?? {} });
      return id;
    }),
    upsertProviderSymbol: vi.fn(
      async (listingId: string, providerId: string, providerSymbol: string) => {
        const row = listingRows.get(listingId);
        if (row) row.providerSymbols[providerId] = providerSymbol;
      },
    ),
    findById: vi.fn(async (id: string) => {
      const row = listingRows.get(id);
      return row ? storedListing(row) : null;
    }),
    findByExchangeSymbol: vi.fn(async (mic: string, symbol: string) => {
      const row = [...listingRows.values()].find(
        (entry) => entry.exchangeMic === mic && entry.symbol === symbol,
      );
      return row ? storedListing(row) : null;
    }),
    findByInstrument: vi.fn(async (instrumentId: string) =>
      [...listingRows.values()]
        .filter((row) => row.instrumentId === instrumentId)
        .map(storedListing),
    ),
    listPrimary: vi.fn(async (instrumentType: 'stock' | 'etf', limit: number) =>
      [...listingRows.values()]
        .map(storedListing)
        .filter((listing) => listing.isPrimary && listing.instrumentType === instrumentType)
        .sort((a, b) => a.symbol.localeCompare(b.symbol))
        .slice(0, limit),
    ),
    search: vi.fn(async (query: string, limit: number) =>
      [...listingRows.values()]
        .map(storedListing)
        .filter(
          (listing) =>
            listing.symbol.toLowerCase().startsWith(query.toLowerCase()) ||
            listing.instrumentName.toLowerCase().includes(query.toLowerCase()),
        )
        .slice(0, limit),
    ),
  };

  const marketData: MarketDataRepository = {
    upsertQuote: vi.fn(async (listingId, quote, source) => {
      quotes.set(listingId, { quote, provenance: source });
    }),
    getQuote: vi.fn(async (listingId: string) => quotes.get(listingId) ?? null),
    upsertPriceBars: vi.fn(async (listingId, interval, _currency, bars) => {
      const last = bars.at(-1)?.date;
      if (last) latestPriceDates.set(`${listingId}|${interval}`, last);
    }),
    getPriceBars: vi.fn(async () => []),
    getLatestPriceDate: vi.fn(
      async (listingId: string, interval: string) =>
        latestPriceDates.get(`${listingId}|${interval}`) ?? null,
    ),
    upsertDividends: vi.fn(async (listingId, _events, source) => {
      dividendsFetchedAt.set(listingId, source.fetchedAt);
    }),
    getDividends: vi.fn(async () => []),
    getDividendsFetchedAt: vi.fn(
      async (listingId: string) => dividendsFetchedAt.get(listingId) ?? null,
    ),
  };

  const statements: StatementRepository = {
    upsert: vi.fn(async (instrumentId, saved, source) => {
      savedStatements.push({ instrumentId, statements: saved });
      statementsFetchedAt.set(instrumentId, source.fetchedAt);
    }),
    get: vi.fn(async () => []),
    getLatestFetchedAt: vi.fn(
      async (instrumentId: string) => statementsFetchedAt.get(instrumentId) ?? null,
    ),
  };

  const fxRates: FxRateRepository = {
    upsert: vi.fn(async (rates, source) => {
      for (const rate of rates)
        fxRows.push({ ...rate, providerId: source.providerId, fetchedAt: source.fetchedAt });
    }),
    findOnOrBefore: vi.fn(async (base, quote, date, maxDaysBack) => {
      const earliest = new Date(Date.parse(`${date}T00:00:00Z`) - maxDaysBack * 86_400_000)
        .toISOString()
        .slice(0, 10);
      return (
        fxRows
          .filter(
            (row) =>
              row.base === base &&
              row.quote === quote &&
              row.rateDate <= date &&
              row.rateDate >= earliest,
          )
          .sort((a, b) => b.rateDate.localeCompare(a.rateDate))[0] ?? null
      );
    }),
  };

  const splits: SplitRepository = {
    save: vi.fn(async (instrumentId: string, events: readonly SplitEvent[], source) => {
      splitRows.set(instrumentId, { events: [...events], fetchedAt: source.fetchedAt });
    }),
    get: vi.fn(async (instrumentId: string) => splitRows.get(instrumentId)?.events ?? []),
    getFetchedAt: vi.fn(
      async (instrumentId: string) => splitRows.get(instrumentId)?.fetchedAt ?? null,
    ),
  };

  return {
    instruments,
    listings,
    marketData,
    statements,
    fxRates,
    splits,
    state: {
      splitRows,
      quotes,
      latestPriceDates,
      dividendsFetchedAt,
      statementsFetchedAt,
      fxRows,
      savedStatements,
      identifierRows,
    },
  };
}

/** Hamis adatforrás: minden metódus `vi.fn`, alapértelmezésben `NOT_FOUND`. */
export function createFakeDataSources(overrides: Partial<DataSources> = {}): {
  [K in keyof DataSources]: ReturnType<typeof vi.fn> & DataSources[K];
} {
  const notFound = async <T>(): Promise<ProviderResult<T>> => fail<T>('NOT_FOUND');
  const base: DataSources = {
    searchInstruments: notFound,
    deriveProviderSymbols: async () => ({}),
    findCompanyIdentity: notFound,
    findCompanyByLegalName: notFound,
    findLei: notFound,
    latestQuote: notFound,
    priceHistory: notFound,
    dividends: notFound,
    splits: notFound,
    statements: notFound,
    fxRates: notFound,
    ...overrides,
  };
  return Object.fromEntries(Object.entries(base).map(([name, fn]) => [name, vi.fn(fn)])) as never;
}

export const fixedClock = (iso: string) => ({ now: () => new Date(iso) });
