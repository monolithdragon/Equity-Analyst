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
    findLei: async () => ok({ lei: '529900D6BF99LW9R2E68', legalName: 'SAP SE' }, 'gleif'),
    findCompanyByLegalName: async () =>
      ok({ name: 'SAP SE', ticker: 'SAP', cik: '0001000184', exchangeMic: 'XNYS' }, 'sec_edgar'),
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

  it('nem USA-részvény: LEI (ISIN + név), majd a LEI hivatalos nevével SEC CIK – tickerrel nem (Xetra ALV ≠ SEC ALV)', async () => {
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
    expect(dataSources.findCompanyByLegalName).toHaveBeenCalledWith('SAP SE');
    expect((await repos.instruments.findById(result.instrumentId))?.identifiers).toEqual([
      { idType: 'ISIN', value: 'DE0007164600' },
      { idType: 'LEI', value: '529900D6BF99LW9R2E68' },
      { idType: 'CIK', value: '0001000184' },
    ]);
    expect((await repos.listings.findById(result.listingId))?.providerSymbols).toEqual({
      twelve_data: 'SAP:XETR',
      alpha_vantage: 'SAP.DEX',
    });
  });

  it('nem USA-részvény: hivatalos név nélkül vagy a SEC-ben nem egyértelmű névvel nincs CIK (csak LEI)', async () => {
    const noName = setup({
      findLei: async () => ok({ lei: '529900W3MOO00A18X956', legalName: null }, 'gleif'),
    });
    const otpInput = input({
      name: 'OTP Bank Plc',
      symbol: 'OTP',
      exchangeMic: 'XBUD',
      tradingCurrency: 'HUF',
      isin: 'HU0000061726',
      figi: null,
      shareClassFigi: null,
    });
    const first = await noName.add.execute(otpInput);
    expect(noName.dataSources.findCompanyByLegalName).not.toHaveBeenCalled();
    expect((await noName.repos.instruments.findById(first.instrumentId))?.identifiers).toEqual([
      { idType: 'ISIN', value: 'HU0000061726' },
      { idType: 'LEI', value: '529900W3MOO00A18X956' },
    ]);

    const notInSec = setup({ findCompanyByLegalName: async () => fail('NOT_FOUND') });
    const second = await notInSec.add.execute(otpInput);
    expect(
      (await notInSec.repos.instruments.findById(second.instrumentId))?.identifiers,
    ).not.toContainEqual(expect.objectContaining({ idType: 'CIK' }));
  });

  it('tickerrel felvett jegyzés újra kiválasztva ISIN-nel → ISIN, LEI és CIK pótlódik, majd frissít', async () => {
    const { add, repos, dataSources, refresh } = setup({
      findLei: async ({ isin }) =>
        isin
          ? ok({ lei: '529900D6BF99LW9R2E68', legalName: 'SAP SE' }, 'gleif')
          : fail('NOT_FOUND'),
    });
    const sap = {
      name: 'SAP SE',
      symbol: 'SAP',
      exchangeMic: 'XETR',
      tradingCurrency: 'EUR',
      figi: null,
      shareClassFigi: null,
    } as const;
    const byTicker = await add.execute(input({ ...sap, isin: null }));
    expect((await repos.instruments.findById(byTicker.instrumentId))?.identifiers).toEqual([]);

    const byIsin = await add.execute(input({ ...sap, isin: 'DE0007164600' }));
    expect(byIsin).toMatchObject({ created: false, instrumentId: byTicker.instrumentId });
    expect((await repos.instruments.findById(byTicker.instrumentId))?.identifiers).toEqual([
      { idType: 'ISIN', value: 'DE0007164600' },
      { idType: 'LEI', value: '529900D6BF99LW9R2E68' },
      { idType: 'CIK', value: '0001000184' },
    ]);
    expect(dataSources.findLei).toHaveBeenLastCalledWith({ isin: 'DE0007164600', name: 'SAP SE' });
    expect(refresh.execute).toHaveBeenLastCalledWith(byTicker.listingId);

    // Minden azonosító megvan → harmadszorra nincs újabb külső keresés.
    const calls = vi.mocked(dataSources.findLei).mock.calls.length;
    await add.execute(input({ ...sap, isin: 'DE0007164600' }));
    expect(vi.mocked(dataSources.findLei).mock.calls.length).toBe(calls);
  });

  it('létező jegyzés: a már tárolt, eltérő LEI-t nem írja felül, és az ütköző névvel nem keres CIK-et', async () => {
    const { add, repos, dataSources } = setup({ findLei: async () => fail('NOT_FOUND') });
    const first = await add.execute(
      input({
        name: 'SAP SE',
        symbol: 'SAP',
        exchangeMic: 'XETR',
        tradingCurrency: 'EUR',
        isin: null,
        figi: null,
        shareClassFigi: null,
      }),
    );
    await repos.instruments.addIdentifiers(first.instrumentId, [
      { idType: 'LEI', value: '529900D6BF99LW9R2E68' },
    ]);
    vi.mocked(dataSources.findLei).mockImplementation(async () =>
      ok({ lei: '529900W3MOO00A18X956', legalName: 'OTP Bank Nyrt.' }, 'gleif'),
    );
    vi.mocked(dataSources.findCompanyByLegalName).mockClear();
    await add.execute(
      input({
        name: 'SAP SE',
        symbol: 'SAP',
        exchangeMic: 'XETR',
        tradingCurrency: 'EUR',
        isin: null,
        figi: null,
        shareClassFigi: null,
      }),
    );
    expect(dataSources.findCompanyByLegalName).not.toHaveBeenCalled();
    expect(
      (await repos.instruments.findById(first.instrumentId))?.identifiers.filter(
        (identifier) => identifier.idType === 'LEI',
      ),
    ).toEqual([{ idType: 'LEI', value: '529900D6BF99LW9R2E68' }]);
  });

  it('létező jegyzés: a másik instrumentumhoz tartozó ISIN-t nem veszi át, és nem keres azonosítót', async () => {
    const { add, repos, dataSources } = setup();
    await add.execute(input());
    const other = await add.execute(
      input({
        name: 'Other',
        symbol: 'OTH',
        exchangeMic: 'XETR',
        tradingCurrency: 'EUR',
        isin: null,
        figi: null,
        shareClassFigi: null,
      }),
    );
    vi.mocked(dataSources.findLei).mockClear();
    await add.execute(
      input({
        name: 'Other',
        symbol: 'OTH',
        exchangeMic: 'XETR',
        tradingCurrency: 'EUR',
        isin: 'US0378331005',
        figi: null,
        shareClassFigi: null,
      }),
    );
    expect(dataSources.findLei).not.toHaveBeenCalled();
    expect((await repos.instruments.findById(other.instrumentId))?.identifiers).not.toContainEqual({
      idType: 'ISIN',
      value: 'US0378331005',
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
