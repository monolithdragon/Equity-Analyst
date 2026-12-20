import { NotFoundError } from '@/application/errors';
import type { Clock } from '@/application/ports/clock';
import type {
  DataSources,
  InstrumentContext,
  ListingContext,
} from '@/application/ports/data-sources';
import type { ProviderErrorCode, ProviderResult } from '@/application/ports/provider-result';
import type {
  InstrumentRepository,
  ListingRepository,
  MarketDataRepository,
  SplitRepository,
  StatementRepository,
} from '@/application/ports/repositories';
import type { Provenance } from '@/domain/shared/data-point';
import type { IsoDate } from '@/domain/shared/period';

/**
 * Frissességi idők (docs/04_SYSTEM_ARCHITECTURE.md 9. fejezet, egyszerűsítve a Phase 06-ban):
 * napvégi ár 24 óra; kimutatás 7 nap; osztalék 7 nap; napi idősor növekményes (csak a hiányzó napok);
 * a hosszú (heti) előzmény – csak nem USA-jegyzésnél, ahol a napi forrás 100 napot ad – 7 naponként.
 */
export const QUOTE_TTL_MS = 24 * 60 * 60 * 1000;
export const STATEMENTS_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const DIVIDENDS_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Felosztás ritka esemény: 30 naponként elég újra lekérni (az Alpha Vantage napi kerete 25 kérés). */
export const SPLITS_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const WEEKLY_HISTORY_TTL_DAYS = 7;
/** Az első napi letöltés ennyi évre megy vissza (az FMP ingyen ~5 évet ad). */
export const DAILY_HISTORY_YEARS = 5;
/** A heti idősor (Alpha Vantage) ennyi évre megy vissza. */
export const WEEKLY_HISTORY_YEARS = 25;
export const STATEMENT_REQUEST = { periodTypes: ['FY', 'Q'] as const, limit: 10 };

const US_MICS = new Set(['XNYS', 'XNAS', 'ARCX', 'XASE', 'BATS']);
const DAY_MS = 86_400_000;

export type RefreshCapability =
  'quote' | 'price_history_daily' | 'price_history_weekly' | 'dividends' | 'splits' | 'statements';

export type RefreshTaskStatus =
  | 'success'
  | 'skipped_fresh'
  | 'not_found'
  | 'unsupported'
  | 'rate_limited'
  | 'quota_exhausted'
  | 'failed';

export interface RefreshTaskResult {
  readonly capability: RefreshCapability;
  readonly status: RefreshTaskStatus;
  readonly providerId: string | null;
  /** Sikeres mentésnél a mentett elemek száma (pl. napok). */
  readonly count: number | null;
}

export interface RefreshSummary {
  readonly listingId: string;
  readonly instrumentId: string;
  /** success: minden friss vagy sikeres · partial: van, ami nem sikerült · failed: semmi nem sikerült. */
  readonly status: 'success' | 'partial' | 'failed';
  readonly tasks: readonly RefreshTaskResult[];
}

export interface RefreshInstrumentDataDependencies {
  readonly listings: ListingRepository;
  readonly instruments: InstrumentRepository;
  readonly marketData: MarketDataRepository;
  readonly statements: StatementRepository;
  readonly splits: SplitRepository;
  readonly dataSources: DataSources;
  readonly clock: Clock;
  /**
   * Belső (adatbázis-) hiba jelzése; alapértelmezés: egy JSON-sor a szerver konzoljára. Csak a képesség és a hiba
   * neve/üzenete kerül bele (a repository-hiba üzenete a művelet neve, pl. `income_statements.upsert`).
   */
  readonly onInternalError?: (event: RefreshInternalError) => void;
}

export interface RefreshInternalError {
  readonly event: 'refresh_task_failed';
  readonly capability: RefreshCapability;
  readonly errorName: string;
  readonly message: string;
}

const defaultInternalError = (event: RefreshInternalError) => console.error(JSON.stringify(event));

function statusFor(code: ProviderErrorCode): RefreshTaskStatus {
  switch (code) {
    case 'NOT_FOUND':
      return 'not_found';
    case 'UNSUPPORTED':
      return 'unsupported';
    case 'RATE_LIMITED':
      return 'rate_limited';
    case 'QUOTA_EXHAUSTED':
      return 'quota_exhausted';
    default:
      return 'failed';
  }
}

const isoDay = (time: number): IsoDate => new Date(time).toISOString().slice(0, 10);
const shiftDays = (date: IsoDate, days: number): IsoDate =>
  isoDay(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS);
const shiftYears = (date: IsoDate, years: number): IsoDate =>
  `${Number(date.slice(0, 4)) + years}${date.slice(4)}`.replace(/-02-29$/, '-02-28');

/**
 * Egy jegyzés adatainak frissítése képességenként (T-06-12): ár, napi (és nem USA-nál heti) idősor, osztalék,
 * részvénynél kimutatás. A friss adatra nem megy kérés (`skipped_fresh`), kivéve `force`-nál. Egy képesség hibája
 * nem állítja meg a többit. A napi idősor `force` mellett is növekményes (a meglévő napokat nem kéri újra).
 */
export function makeRefreshInstrumentData(deps: RefreshInstrumentDataDependencies) {
  async function task(
    capability: RefreshCapability,
    run: () => Promise<RefreshTaskResult | null>,
  ): Promise<RefreshTaskResult> {
    try {
      return (
        (await run()) ?? { capability, status: 'skipped_fresh', providerId: null, count: null }
      );
    } catch (error) {
      // Adatbázis-hiba: a képesség sikertelen, a többi fut tovább; a hiba neve a szerveroldali naplóba kerül.
      (deps.onInternalError ?? defaultInternalError)({
        event: 'refresh_task_failed',
        capability,
        errorName: error instanceof Error ? error.name : typeof error,
        message: error instanceof Error ? error.message.slice(0, 160) : '',
      });
      return { capability, status: 'failed', providerId: null, count: null };
    }
  }

  async function save<T>(
    capability: RefreshCapability,
    result: ProviderResult<T>,
    persist: (data: T, provenance: Provenance) => Promise<number>,
  ): Promise<RefreshTaskResult> {
    if (!result.ok)
      return { capability, status: statusFor(result.error.code), providerId: null, count: null };
    const count = await persist(result.data, result.provenance);
    return { capability, status: 'success', providerId: result.provenance.providerId, count };
  }

  return {
    async execute(
      listingId: string,
      options: { readonly force?: boolean } = {},
    ): Promise<RefreshSummary> {
      const force = options.force === true;
      const stored = await deps.listings.findById(listingId);
      if (!stored) throw new NotFoundError('A jegyzés nem található.');
      const instrument = await deps.instruments.findById(stored.instrumentId);
      if (!instrument) throw new NotFoundError('Az instrumentum nem található.');

      const now = deps.clock.now().getTime();
      const today = isoDay(now);
      const isFresh = (fetchedAt: string | null | undefined, ttlMs: number) =>
        !force && fetchedAt != null && now - Date.parse(fetchedAt) < ttlMs;

      const listing: ListingContext = {
        listingId: stored.id,
        instrumentId: stored.instrumentId,
        instrumentType: stored.instrumentType,
        exchangeMic: stored.exchangeMic,
        symbol: stored.symbol,
        tradingCurrency: stored.tradingCurrency,
        providerSymbols: stored.providerSymbols,
      };
      const context: InstrumentContext = {
        instrumentId: instrument.id,
        identifiers: instrument.identifiers,
        listing,
      };

      // Sorban (nem párhuzamosan): az Alpha Vantage ≤ 1 kérés/s, és a kvótát is így kíméljük.
      const tasks: RefreshTaskResult[] = [];

      tasks.push(
        await task('quote', async () => {
          const current = await deps.marketData.getQuote(listing.listingId);
          if (isFresh(current?.provenance.fetchedAt, QUOTE_TTL_MS)) return null;
          const result = await deps.dataSources.latestQuote(listing);
          return save('quote', result, async (quote, provenance) => {
            await deps.marketData.upsertQuote(listing.listingId, quote, provenance);
            return 1;
          });
        }),
      );

      tasks.push(
        await task('price_history_daily', async () => {
          const latest = await deps.marketData.getLatestPriceDate(listing.listingId, '1d');
          if (latest !== null && latest >= shiftDays(today, -1)) return null;
          const from =
            latest === null ? shiftYears(today, -DAILY_HISTORY_YEARS) : shiftDays(latest, 1);
          const result = await deps.dataSources.priceHistory(listing, {
            from,
            to: today,
            interval: '1d',
          });
          return save('price_history_daily', result, async (bars, provenance) => {
            await deps.marketData.upsertPriceBars(
              listing.listingId,
              '1d',
              listing.tradingCurrency,
              bars,
              provenance,
            );
            return bars.length;
          });
        }),
      );

      if (!US_MICS.has(listing.exchangeMic)) {
        tasks.push(
          await task('price_history_weekly', async () => {
            const latest = await deps.marketData.getLatestPriceDate(listing.listingId, '1wk');
            if (!force && latest !== null && latest >= shiftDays(today, -WEEKLY_HISTORY_TTL_DAYS))
              return null;
            const result = await deps.dataSources.priceHistory(listing, {
              from: shiftYears(today, -WEEKLY_HISTORY_YEARS),
              to: today,
              interval: '1wk',
            });
            return save('price_history_weekly', result, async (bars, provenance) => {
              await deps.marketData.upsertPriceBars(
                listing.listingId,
                '1wk',
                listing.tradingCurrency,
                bars,
                provenance,
              );
              return bars.length;
            });
          }),
        );
      }

      tasks.push(
        await task('dividends', async () => {
          if (
            isFresh(
              await deps.marketData.getDividendsFetchedAt(listing.listingId),
              DIVIDENDS_TTL_MS,
            )
          )
            return null;
          const result = await deps.dataSources.dividends(listing);
          return save('dividends', result, async (events, provenance) => {
            await deps.marketData.upsertDividends(listing.listingId, events, provenance);
            return events.length;
          });
        }),
      );

      if (listing.instrumentType === 'stock') {
        tasks.push(
          await task('splits', async () => {
            if (isFresh(await deps.splits.getFetchedAt(instrument.id), SPLITS_TTL_MS)) return null;
            const result = await deps.dataSources.splits(listing);
            return save('splits', result, async (events, provenance) => {
              await deps.splits.save(instrument.id, events, provenance);
              return events.length;
            });
          }),
        );
        tasks.push(
          await task('statements', async () => {
            if (isFresh(await deps.statements.getLatestFetchedAt(instrument.id), STATEMENTS_TTL_MS))
              return null;
            const result = await deps.dataSources.statements(context, STATEMENT_REQUEST);
            return save('statements', result, async (statements, provenance) => {
              await deps.statements.upsert(instrument.id, statements, provenance);
              return statements.periods.length;
            });
          }),
        );
      }

      const ok = (status: RefreshTaskStatus) => status === 'success' || status === 'skipped_fresh';
      const okCount = tasks.filter((entry) => ok(entry.status)).length;
      const status = okCount === tasks.length ? 'success' : okCount > 0 ? 'partial' : 'failed';
      return { listingId: listing.listingId, instrumentId: instrument.id, status, tasks };
    },
  };
}

export type RefreshInstrumentData = ReturnType<typeof makeRefreshInstrumentData>;
