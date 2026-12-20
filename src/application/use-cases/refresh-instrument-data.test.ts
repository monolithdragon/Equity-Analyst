import { describe, expect, it } from 'vitest';
import { NotFoundError } from '@/application/errors';
import type { DataSources } from '@/application/ports/data-sources';
import type { PriceBar } from '@/application/ports/market-data-provider';
import { currencyCode } from '@/domain/shared/currency';
import { dec } from '@/domain/shared/decimal';
import { makeRefreshInstrumentData } from './refresh-instrument-data';
import {
  createFakeDataSources,
  createMemoryRepositories,
  fail,
  fixedClock,
  ok,
  provenance,
} from './test-fixtures';

const NOW = '2026-12-20T10:00:00.000Z';
const bar = (date: string): PriceBar => ({
  date,
  open: null,
  high: null,
  low: null,
  close: dec('10'),
  adjustedClose: null,
  volume: null,
});

async function setup(
  options: { mic?: string; type?: 'stock' | 'etf'; dataSources?: Partial<DataSources> } = {},
) {
  const repos = createMemoryRepositories();
  const instrumentId = await repos.instruments.create({
    instrumentType: options.type ?? 'stock',
    name: 'Teszt',
    countryCode: null,
    providerId: 'fake',
    fetchedAt: NOW,
    quality: 'B',
  });
  await repos.instruments.addIdentifiers(instrumentId, [{ idType: 'CIK', value: '0000320193' }]);
  const listingId = await repos.listings.upsert({
    instrumentId,
    exchangeMic: options.mic ?? 'XNAS',
    symbol: 'AAPL',
    tradingCurrency: currencyCode('USD'),
    figi: null,
    isPrimary: true,
  });
  await repos.listings.upsertProviderSymbol(listingId, 'fmp', 'AAPL');
  const dataSources = createFakeDataSources({
    latestQuote: async () =>
      ok(
        {
          price: dec('337.76'),
          previousClose: null,
          currency: currencyCode('USD'),
          quoteTime: NOW,
          delay: 'delayed' as const,
        },
        'fmp',
      ),
    priceHistory: async (_listing, range) =>
      ok([bar(range.from), bar(range.to)], range.interval === '1d' ? 'fmp' : 'alpha_vantage'),
    dividends: async () =>
      ok(
        [
          {
            exDate: '2026-11-12',
            payDate: null,
            amount: dec('0.27'),
            currency: currencyCode('USD'),
            dividendType: 'regular' as const,
          },
        ],
        'fmp',
      ),
    splits: async () => ok([], 'alpha_vantage'),
    statements: async () => ok({ periods: [] }, 'sec_edgar'),
    ...options.dataSources,
  });
  const refresh = makeRefreshInstrumentData({ ...repos, dataSources, clock: fixedClock(NOW) });
  return { repos, dataSources, refresh, instrumentId, listingId };
}

const statusOf = (
  summary: Awaited<ReturnType<ReturnType<typeof makeRefreshInstrumentData>['execute']>>,
) => Object.fromEntries(summary.tasks.map((task) => [task.capability, task.status]));

describe('RefreshInstrumentData', () => {
  it('ismeretlen jegyzés → NotFoundError', async () => {
    const { refresh } = await setup();
    await expect(refresh.execute('no-such-listing')).rejects.toThrow(NotFoundError);
  });

  it('első frissítés (USA-részvény): ár, 5 év napi idősor, osztalék, kimutatás – mentve; heti idősor nincs (USA)', async () => {
    const { refresh, repos, dataSources, listingId, instrumentId } = await setup();

    const summary = await refresh.execute(listingId);

    expect(summary.status).toBe('success');
    expect(statusOf(summary)).toEqual({
      quote: 'success',
      price_history_daily: 'success',
      dividends: 'success',
      splits: 'success',
      statements: 'success',
    });
    // Felosztás nélkül is mentjük a lekérés tényét (0 eseménnyel) – így a TTL működik.
    expect(repos.splits.save).toHaveBeenCalledWith(
      instrumentId,
      [],
      expect.objectContaining({ providerId: 'alpha_vantage' }),
    );
    expect(dataSources.priceHistory).toHaveBeenCalledWith(expect.objectContaining({ listingId }), {
      from: '2021-12-20',
      to: '2026-12-20',
      interval: '1d',
    });
    expect(summary.tasks.find((task) => task.capability === 'quote')).toMatchObject({
      providerId: 'fmp',
      count: 1,
    });
    expect(summary.tasks.find((task) => task.capability === 'price_history_daily')).toMatchObject({
      count: 2,
    });
    expect(repos.statements.upsert).toHaveBeenCalledWith(
      instrumentId,
      { periods: [] },
      expect.objectContaining({ providerId: 'sec_edgar' }),
    );
    // A kimutatás-lánc megkapja az azonosítókat (CIK) és a jegyzés szolgáltatói szimbólumait.
    expect(dataSources.statements).toHaveBeenCalledWith(
      expect.objectContaining({
        identifiers: [{ idType: 'CIK', value: '0000320193' }],
        listing: expect.objectContaining({ providerSymbols: { fmp: 'AAPL' } }),
      }),
      { periodTypes: ['FY', 'Q'], limit: 10 },
    );
  });

  it('második frissítés azonnal: minden friss → nincs szolgáltatói hívás (TTL)', async () => {
    const { refresh, dataSources, listingId } = await setup();
    await refresh.execute(listingId);
    for (const fn of Object.values(dataSources)) fn.mockClear();

    const summary = await refresh.execute(listingId);

    expect(summary.status).toBe('success');
    expect(new Set(summary.tasks.map((task) => task.status))).toEqual(new Set(['skipped_fresh']));
    expect(dataSources.latestQuote).not.toHaveBeenCalled();
    expect(dataSources.statements).not.toHaveBeenCalled();
  });

  it('felosztás: az események mentve; 30 napon belül nincs újabb lekérés, utána igen', async () => {
    const event = { effectiveDate: '2020-08-31', ratioFrom: dec('1'), ratioTo: dec('4') };
    const { refresh, repos, dataSources, listingId, instrumentId } = await setup({
      dataSources: { splits: async () => ok([event], 'alpha_vantage') },
    });
    const first = await refresh.execute(listingId);
    expect(first.tasks.find((task) => task.capability === 'splits')).toMatchObject({
      status: 'success',
      count: 1,
    });
    expect(await repos.splits.get(instrumentId)).toEqual([event]);
    dataSources.splits.mockClear();
    repos.state.splitRows.set(instrumentId, {
      events: [event],
      fetchedAt: new Date(Date.parse(NOW) - 29 * 86_400_000).toISOString(),
    });
    await refresh.execute(listingId);
    expect(dataSources.splits).not.toHaveBeenCalled();
    repos.state.splitRows.set(instrumentId, {
      events: [event],
      fetchedAt: new Date(Date.parse(NOW) - 31 * 86_400_000).toISOString(),
    });
    await refresh.execute(listingId);
    expect(dataSources.splits).toHaveBeenCalledTimes(1);
  });

  it('force: a TTL-t figyelmen kívül hagyja, de a napi idősor növekményes marad', async () => {
    const { refresh, dataSources, listingId } = await setup();
    await refresh.execute(listingId);
    for (const fn of Object.values(dataSources)) fn.mockClear();

    const summary = await refresh.execute(listingId, { force: true });

    expect(dataSources.latestQuote).toHaveBeenCalledTimes(1);
    expect(dataSources.statements).toHaveBeenCalledTimes(1);
    expect(statusOf(summary).price_history_daily).toBe('skipped_fresh');
  });

  it('növekményes napi idősor: a legutóbbi tárolt nap utáni naptól', async () => {
    const { refresh, repos, dataSources, listingId } = await setup();
    repos.state.latestPriceDates.set(`${listingId}|1d`, '2026-12-10');
    await refresh.execute(listingId);
    expect(dataSources.priceHistory).toHaveBeenCalledWith(expect.anything(), {
      from: '2026-12-11',
      to: '2026-12-20',
      interval: '1d',
    });
  });

  it('elavult ár (> 24 óra) újra lekérődik', async () => {
    const { refresh, repos, dataSources, listingId } = await setup();
    repos.state.quotes.set(listingId, {
      quote: {
        price: dec('1'),
        previousClose: null,
        currency: currencyCode('USD'),
        quoteTime: NOW,
        delay: 'delayed',
      },
      provenance: provenance('fmp', '2026-12-19T09:59:00.000Z'),
    });
    await refresh.execute(listingId);
    expect(dataSources.latestQuote).toHaveBeenCalledTimes(1);
  });

  it('nem USA-jegyzés: heti (hosszú) idősor is – 25 év; ETF-nél nincs kimutatás', async () => {
    const { refresh, dataSources, listingId } = await setup({ mic: 'XETR', type: 'etf' });
    const summary = await refresh.execute(listingId);
    expect(Object.keys(statusOf(summary))).toEqual([
      'quote',
      'price_history_daily',
      'price_history_weekly',
      'dividends',
    ]);
    expect(dataSources.priceHistory).toHaveBeenCalledWith(expect.anything(), {
      from: '2001-12-20',
      to: '2026-12-20',
      interval: '1wk',
    });
    expect(dataSources.statements).not.toHaveBeenCalled();
  });

  it('részhiba: egy képesség hibája nem állítja meg a többit → partial; a hibakód leképezve', async () => {
    const { refresh, listingId } = await setup({
      dataSources: {
        latestQuote: async () => fail('RATE_LIMITED'),
        dividends: async () => fail('NOT_FOUND'),
        splits: async () => fail('RATE_LIMITED'),
        statements: async () => fail('QUOTA_EXHAUSTED'),
      },
    });
    const summary = await refresh.execute(listingId);
    expect(summary.status).toBe('partial');
    expect(statusOf(summary)).toEqual({
      quote: 'rate_limited',
      price_history_daily: 'success',
      dividends: 'not_found',
      splits: 'rate_limited',
      statements: 'quota_exhausted',
    });
  });

  it('minden képesség hibás → failed; adatbázis-hiba → az adott képesség failed', async () => {
    const allFail = await setup({
      dataSources: {
        latestQuote: async () => fail('UNSUPPORTED'),
        priceHistory: async () => fail('UPSTREAM_ERROR'),
        dividends: async () => fail('TIMEOUT'),
        splits: async () => fail('UNSUPPORTED'),
        statements: async () => fail('INVALID_RESPONSE'),
      },
    });
    const summary = await allFail.refresh.execute(allFail.listingId);
    expect(summary.status).toBe('failed');
    expect(statusOf(summary)).toEqual({
      quote: 'unsupported',
      price_history_daily: 'failed',
      dividends: 'failed',
      splits: 'unsupported',
      statements: 'failed',
    });

    const dbFail = await setup();
    dbFail.repos.marketData.upsertQuote = async () => {
      throw new Error('db down');
    };
    const internalErrors: unknown[] = [];
    const refreshWithDbError = makeRefreshInstrumentData({
      ...dbFail.repos,
      dataSources: dbFail.dataSources,
      clock: fixedClock(NOW),
      onInternalError: (event) => internalErrors.push(event),
    });
    const withDbError = await refreshWithDbError.execute(dbFail.listingId);
    expect(statusOf(withDbError).quote).toBe('failed');
    expect(withDbError.status).toBe('partial');
    // A csendben elnyelt adatbázis-hiba a szerveroldali naplóba kerül (T-06-17 élő hiba nyomozása).
    expect(internalErrors).toEqual([
      { event: 'refresh_task_failed', capability: 'quote', errorName: 'Error', message: 'db down' },
    ]);
  });
});
