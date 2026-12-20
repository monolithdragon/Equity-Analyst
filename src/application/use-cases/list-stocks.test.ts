import { describe, expect, it, vi } from 'vitest';
import type { InstrumentViewRepository } from '@/application/ports/repositories';
import { currencyCode } from '@/domain/shared/currency';
import { dec } from '@/domain/shared/decimal';
import { makeListStocks } from './list-stocks';
import { makeRecordInstrumentView } from './record-instrument-view';
import { createMemoryRepositories, provenance } from './test-fixtures';

function memoryViews(): InstrumentViewRepository & { rows: Map<string, string> } {
  const rows = new Map<string, string>();
  return {
    rows,
    recordView: vi.fn(async (userId: string, instrumentId: string, viewedAt: string) => {
      rows.set(`${userId}|${instrumentId}`, viewedAt);
    }),
    listRecent: vi.fn(async (userId: string, limit: number) =>
      [...rows.entries()]
        .filter(([key]) => key.startsWith(`${userId}|`))
        .map(([key, lastViewedAt]) => ({ instrumentId: key.split('|')[1] as string, lastViewedAt }))
        .sort((a, b) => b.lastViewedAt.localeCompare(a.lastViewedAt))
        .slice(0, limit),
    ),
  };
}

async function seed() {
  const repos = createMemoryRepositories();
  const add = async (
    name: string,
    type: 'stock' | 'etf',
    mic: string,
    symbol: string,
    currency: string,
  ) => {
    const id = await repos.instruments.create({
      instrumentType: type,
      name,
      countryCode: null,
      providerId: 'fake',
      fetchedAt: '',
      quality: 'B',
    });
    const listingId = await repos.listings.upsert({
      instrumentId: id,
      exchangeMic: mic,
      symbol,
      tradingCurrency: currencyCode(currency),
      figi: null,
      isPrimary: true,
    });
    return { id, listingId };
  };
  const sap = await add('SAP SE', 'stock', 'XETR', 'SAP', 'EUR');
  const aapl = await add('APPLE INC', 'stock', 'XNAS', 'AAPL', 'USD');
  const spy = await add('SPDR S&P 500', 'etf', 'ARCX', 'SPY', 'USD');
  await repos.marketData.upsertQuote(
    aapl.listingId,
    {
      price: dec('337.76'),
      previousClose: dec('328.73'),
      currency: currencyCode('USD'),
      quoteTime: '2026-12-18T21:00:00.000Z',
      delay: 'delayed',
    },
    provenance('fmp'),
  );
  return { repos, sap, aapl, spy };
}

describe('ListStocks', () => {
  it('csak részvények, ticker szerint; ár és napi változás (X-11); ár nélkül hiányzó, nem 0', async () => {
    const { repos } = await seed();
    const result = await makeListStocks(repos).execute({ userId: 'u1', views: memoryViews() });
    expect(result.stocks.map((item) => item.symbol)).toEqual(['AAPL', 'SAP']);
    const [aapl, sap] = result.stocks;
    expect(aapl?.price).toMatchObject({ value: '337.76', currency: 'USD', status: 'actual' });
    expect(Number(aapl?.dailyChange.value)).toBeCloseTo(337.76 / 328.73 - 1, 12);
    expect(aapl?.dailyChange.formula?.id).toBe('X-11');
    expect(sap?.price).toMatchObject({ value: null, status: 'missing', currency: 'EUR' });
    expect(result.recent).toEqual([]);
  });

  it('legutóbb elemzettek: a felhasználó saját megnyitásai, a legfrissebb elöl; ETF és ismeretlen kimarad', async () => {
    const { repos, sap, aapl, spy } = await seed();
    const views = memoryViews();
    let now = Date.parse('2026-12-20T10:00:00.000Z');
    const record = makeRecordInstrumentView({
      instruments: repos.instruments,
      clock: { now: () => new Date(now) },
    });
    expect(await record.execute({ userId: 'u1', instrumentId: sap.id, views })).toBe(true);
    now += 60_000;
    await record.execute({ userId: 'u1', instrumentId: spy.id, views });
    now += 60_000;
    await record.execute({ userId: 'u1', instrumentId: aapl.id, views });
    await record.execute({ userId: 'u2', instrumentId: sap.id, views });
    expect(await record.execute({ userId: 'u1', instrumentId: 'nope', views })).toBe(false);

    const result = await makeListStocks(repos).execute({ userId: 'u1', views });
    expect(result.recent.map((item) => [item.symbol, item.lastViewedAt])).toEqual([
      ['AAPL', '2026-12-20T10:02:00.000Z'],
      ['SAP', '2026-12-20T10:00:00.000Z'],
    ]);
  });
});
