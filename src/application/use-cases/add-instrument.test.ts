import { describe, expect, it, vi } from 'vitest';
import { ValidationError } from '@/application/errors';
import { currencyCode } from '@/domain/shared/currency';
import { type AddInstrumentInput, makeAddInstrument } from './add-instrument';
import type { RefreshInstrumentData, RefreshSummary } from './refresh-instrument-data';
import {
  createFakeDataSources,
  createMemoryRepositories,
  fail,
  fixedClock,
  ok,
} from './test-fixtures';

const NOW = '2026-12-20T10:00:00.000Z';

const input = (overrides: Partial<AddInstrumentInput> = {}): AddInstrumentInput => ({
  name: 'Apple Inc.',
  symbol: 'AAPL',
  exchangeMic: 'XNAS',
  tradingCurrency: 'USD',
  instrumentType: 'stock',
  isin: 'US0378331005',
  figi: 'BBG000B9Y5X2',
  shareClassFigi: 'BBG001S5N8V8',
  sourceProviderId: 'twelve_data',
  ...overrides,
});

function setup(dataSourceOverrides: Parameters<typeof createFakeDataSources>[0] = {}) {
  const repos = createMemoryRepositories();
  const dataSources = createFakeDataSources({
    deriveProviderSymbols: async (mic, symbol): Promise<Record<string, string>> =>
      mic === 'XNAS'
        ? { fmp: symbol, twelve_data: symbol, alpha_vantage: symbol }
        : { twelve_data: `${symbol}:${mic}`, alpha_vantage: `${symbol}.DEX` },
    findCompanyIdentity: async () =>
      ok(
        { name: 'Apple Inc.', ticker: 'AAPL', cik: '0000320193', exchangeMic: 'XNAS' },
        'sec_edgar',
      ),
    findLei: async () => ok('529900D6BF99LW9R2E68', 'gleif'),
    ...dataSourceOverrides,
  });
  const summary = (listingId: string): RefreshSummary => ({
    listingId,
    instrumentId: 'x',
    status: 'success',
    tasks: [],
  });
  const refresh = {
    execute: vi.fn(async (listingId: string) => summary(listingId)),
  } as unknown as RefreshInstrumentData & {
    execute: ReturnType<typeof vi.fn>;
  };
  const add = makeAddInstrument({
    ...repos,
    dataSources,
    refreshInstrumentData: refresh,
    clock: fixedClock(NOW),
  });
  return { repos, dataSources, refresh, add };
}

describe('AddInstrument', () => {
  it.each([
    ['hiányzó pénznem', { tradingCurrency: '' }],
    ['rossz MIC', { exchangeMic: 'xnas' }],
    ['rossz ISIN-ellenőrzőszám', { isin: 'US0378331006' }],
    ['ismeretlen típus', { instrumentType: 'bond' as never }],
    ['rossz FIGI', { figi: 'ABC' }],
  ])('érvénytelen bemenet (%s) → ValidationError', async (_case, overrides) => {
    const { add, repos } = setup();
    await expect(add.execute(input(overrides))).rejects.toThrow(ValidationError);
    expect(repos.instruments.create).not.toHaveBeenCalled();
  });

  it('új USA-részvény: instrumentum + elsődleges jegyzés + szolgáltatói szimbólumok + ISIN/FIGI/CIK + frissítés', async () => {
    const { add, repos, dataSources, refresh } = setup();

    const result = await add.execute(input());

    expect(result.created).toBe(true);
    expect(result.instrumentType).toBe('stock');
    expect(result.refresh).toMatchObject({ listingId: result.listingId, status: 'success' });
    const listing = await repos.listings.findById(result.listingId);
    expect(listing).toMatchObject({
      instrumentId: result.instrumentId,
      exchangeMic: 'XNAS',
      symbol: 'AAPL',
      tradingCurrency: 'USD',
      figi: 'BBG000B9Y5X2',
      isPrimary: true,
      providerSymbols: {
        fmp: 'AAPL',
        twelve_data: 'AAPL',
        alpha_vantage: 'AAPL',
        openfigi: 'BBG000B9Y5X2',
      },
    });
    expect((await repos.instruments.findById(result.instrumentId))?.identifiers).toEqual([
      { idType: 'ISIN', value: 'US0378331005' },
      { idType: 'FIGI_SHARE_CLASS', value: 'BBG001S5N8V8' },
      { idType: 'CIK', value: '0000320193' },
    ]);
    expect(repos.instruments.create).toHaveBeenCalledWith(
      expect.objectContaining({ providerId: 'twelve_data', quality: 'B', fetchedAt: NOW }),
    );
    expect(dataSources.findLei).not.toHaveBeenCalled();
    expect(refresh.execute).toHaveBeenCalledWith(result.listingId);
  });

  it('nem USA-részvény: LEI-keresés ISIN-nel és névvel (CIK-keresés nincs – a ticker nem egyértelmű tőzsdék között)', async () => {
    const { add, repos, dataSources } = setup();
    const result = await add.execute(
      input({
        name: 'SAP SE',
        symbol: 'SAP',
        exchangeMic: 'XETR',
        tradingCurrency: 'EUR',
        isin: 'DE0007164600',
        figi: null,
        shareClassFigi: null,
      }),
    );
    expect(dataSources.findLei).toHaveBeenCalledWith({ isin: 'DE0007164600', name: 'SAP SE' });
    expect(dataSources.findCompanyIdentity).not.toHaveBeenCalled();
    expect((await repos.instruments.findById(result.instrumentId))?.identifiers).toContainEqual({
      idType: 'LEI',
      value: '529900D6BF99LW9R2E68',
    });
    expect((await repos.listings.findById(result.listingId))?.providerSymbols).toEqual({
      twelve_data: 'SAP:XETR',
      alpha_vantage: 'SAP.DEX',
    });
  });

  it('ugyanaz a jegyzés másodszor → nincs új instrumentum, created: false (idempotens)', async () => {
    const { add, repos } = setup();
    const first = await add.execute(input());
    const second = await add.execute(input());
    expect(second).toMatchObject({
      instrumentId: first.instrumentId,
      listingId: first.listingId,
      created: false,
    });
    expect(repos.instruments.create).toHaveBeenCalledTimes(1);
  });

  it('ugyanaz az ISIN másik tőzsdén → ugyanaz az instrumentum, a második jegyzés nem elsődleges', async () => {
    const { add, repos } = setup();
    const nasdaq = await add.execute(input());
    const xetra = await add.execute(
      input({ symbol: 'APC', exchangeMic: 'XETR', tradingCurrency: 'EUR', figi: 'BBG000DH0LL7' }),
    );
    expect(xetra.instrumentId).toBe(nasdaq.instrumentId);
    expect(xetra.instrumentType).toBe('stock');
    expect((await repos.listings.findById(xetra.listingId))?.isPrimary).toBe(false);
    expect(repos.instruments.create).toHaveBeenCalledTimes(1);
  });

  it('az azonosító-keresés hibája nem akadályozza a hozzáadást; ETF-nél nincs CIK/LEI-keresés', async () => {
    const failing = setup({ findCompanyIdentity: async () => fail('TIMEOUT') });
    const result = await failing.add.execute(input({ isin: null, shareClassFigi: null }));
    expect(result.created).toBe(true);
    expect((await failing.repos.instruments.findById(result.instrumentId))?.identifiers).toEqual(
      [],
    );

    const etf = setup();
    await etf.add.execute(
      input({
        name: 'SPDR S&P 500',
        symbol: 'SPY',
        exchangeMic: 'XNAS',
        instrumentType: 'etf',
        isin: null,
      }),
    );
    expect(etf.dataSources.findCompanyIdentity).not.toHaveBeenCalled();
    expect(etf.dataSources.findLei).not.toHaveBeenCalled();
  });

  it('a jegyzés mentése hibázik (pl. nem támogatott pénznem, FK) → ValidationError', async () => {
    const { add, repos } = setup();
    repos.listings.upsert = async () => {
      throw new Error('foreign key violation');
    };
    await expect(add.execute(input({ tradingCurrency: 'ARS' }))).rejects.toThrow(
      'Ez a tőzsde vagy pénznem jelenleg nem támogatott.',
    );
  });

  it('refresh: false → nincs automatikus frissítés', async () => {
    const { add, refresh } = setup();
    const result = await add.execute(input(), { refresh: false });
    expect(result.refresh).toBeNull();
    expect(refresh.execute).not.toHaveBeenCalled();
    expect(currencyCode('USD')).toBe('USD');
  });
});
