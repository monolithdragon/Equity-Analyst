import { describe, expect, it, vi } from 'vitest';
import type { ListingContext } from '@/application/ports/data-sources';
import type { InstrumentCandidate } from '@/application/ports/instrument-search-provider';
import type { ProviderResult } from '@/application/ports/provider-result';
import { currencyCode } from '@/domain/shared/currency';
import {
  type DataSourceAdapters,
  createDataSources,
  mergeCandidates,
  mostCommonSymbol,
} from './data-sources';
import type { KnownProviderId } from './provider-catalog';
import { deriveProviderSymbols } from './provider-symbols';
import type { UpdateLogEntry } from './registry';

const provenanceOf = (providerId: string) => ({
  providerId,
  fetchedAt: '2026-12-20T10:00:00.000Z',
  delay: 'end_of_day' as const,
  quality: 'B' as const,
});
const okFrom = <T>(providerId: string, data: T): ProviderResult<T> => ({
  ok: true,
  data,
  provenance: provenanceOf(providerId),
});
const notFound = (providerId: string): ProviderResult<never> => ({
  ok: false,
  error: { providerId, code: 'NOT_FOUND' },
});

const candidate = (overrides: Partial<InstrumentCandidate>): InstrumentCandidate => ({
  name: 'SAP SE',
  symbol: 'SAP',
  exchangeMic: 'XETR',
  tradingCurrency: null,
  instrumentType: 'stock',
  isin: null,
  figi: null,
  shareClassFigi: null,
  providerSymbol: 'x',
  ...overrides,
});

const EXCHANGE_CODES = new Map<KnownProviderId, ReadonlyMap<string, string>>([
  [
    'alpha_vantage',
    new Map([
      ['DEX', 'XETR'],
      ['LON', 'XLON'],
    ]),
  ],
]);

function setup(configured: Partial<Record<'av' | 'fmp' | 'td' | 'sec', boolean>> = {}) {
  const calls: string[] = [];
  const track = <T>(name: string, result: ProviderResult<T>) =>
    vi.fn(async () => {
      calls.push(name);
      return result;
    });
  const quote = (id: string) => okFrom(id, { price: { id } });
  const adapters = {
    sec: {
      configured: configured.sec ?? true,
      statements: {
        id: 'sec_edgar',
        getStatements: track('sec.statements', okFrom('sec_edgar', { periods: [] })),
      },
      directory: {
        id: 'sec_edgar',
        findByTicker: track('sec.directory', okFrom('sec_edgar', { cik: '0000320193' })),
      },
    },
    xbrlFilings: {
      id: 'xbrl_filings',
      getStatements: track('xbrl.statements', okFrom('xbrl_filings', { periods: [] })),
    },
    openFigi: {
      id: 'openfigi',
      search: track(
        'openfigi.search',
        okFrom('openfigi', [candidate({ isin: 'DE0007164600', figi: 'BBG000BG7GX2' })]),
      ),
    },
    leiResolver: { findLei: track('gleif.lei', okFrom('gleif', '529900D6BF99LW9R2E68')) },
    frankfurter: {
      ecb: { id: 'frankfurter', getRates: track('frankfurter.ecb', notFound('frankfurter')) },
      mnb: { id: 'frankfurter', getRates: track('frankfurter.mnb', okFrom('frankfurter', [])) },
    },
    alphaVantage: {
      configured: configured.av ?? true,
      provider: {
        id: 'alpha_vantage',
        search: track('av.search', okFrom('alpha_vantage', [])),
        getLatestQuote: track('av.quote', quote('alpha_vantage')),
        getHistoricalPrices: track('av.history', okFrom('alpha_vantage', [])),
        getDividends: track('av.dividends', okFrom('alpha_vantage', [])),
        getStatements: track('av.statements', okFrom('alpha_vantage', { periods: [] })),
        getEtfProfile: vi.fn(),
        getHoldings: vi.fn(),
      },
    },
    fmp: {
      configured: configured.fmp ?? true,
      provider: {
        id: 'fmp',
        search: track('fmp.search', okFrom('fmp', [])),
        getLatestQuote: track('fmp.quote', notFound('fmp')),
        getHistoricalPrices: track('fmp.history', okFrom('fmp', [])),
        getDividends: track('fmp.dividends', okFrom('fmp', [])),
        getStatements: track('fmp.statements', okFrom('fmp', { periods: [] })),
      },
    },
    twelveData: {
      configured: configured.td ?? true,
      provider: {
        id: 'twelve_data',
        search: track(
          'td.search',
          okFrom('twelve_data', [candidate({ tradingCurrency: currencyCode('EUR'), figi: null })]),
        ),
        getLatestQuote: track('td.quote', quote('twelve_data')),
        getHistoricalPrices: track('td.history', okFrom('twelve_data', [])),
      },
    },
  } as unknown as DataSourceAdapters;
  const consume = vi.fn(async () => true);
  const logs: UpdateLogEntry[] = [];
  const sources = createDataSources(adapters, {
    quota: { consume },
    log: { write: async (entry) => void logs.push(entry) },
    exchangeCodes: EXCHANGE_CODES,
  });
  return { sources, calls, consume, logs, adapters };
}

const listing = (exchangeMic: string, providerSymbols: Record<string, string>): ListingContext => ({
  listingId: 'l-1',
  instrumentId: 'i-1',
  instrumentType: 'stock',
  exchangeMic,
  symbol: 'X',
  tradingCurrency: currencyCode('USD'),
  providerSymbols,
});

describe('DataSources – keresés', () => {
  it('szöveges keresés: Twelve Data elöl; hozzáadható jelöltnél megáll (OpenFIGI nem kell)', async () => {
    const { sources, calls } = setup();
    const result = await sources.searchInstruments('SAP');
    expect(calls).toEqual(['td.search']);
    expect(result.ok && result.provenance.providerId).toBe('twelve_data');
  });

  it('ISIN-keresés: OpenFIGI elöl, a Twelve Data pótolja a pénznemet (mezőnként, azonos MIC + ticker)', async () => {
    const { sources, calls, adapters } = setup();
    const result = await sources.searchInstruments('DE0007164600');
    expect(calls).toEqual(['openfigi.search', 'td.search']);
    // A Twelve Data az OpenFIGI tickerével kap kérést (az ISIN-t nem ismeri).
    expect(adapters.twelveData.provider.search).toHaveBeenCalledWith('SAP', undefined);
    expect(result.ok && result.data[0]).toMatchObject({
      isin: 'DE0007164600',
      figi: 'BBG000BG7GX2',
      tradingCurrency: 'EUR',
    });
    expect(result.ok && result.provenance.providerId).toBe('openfigi');
  });

  it('kulcs nélküli Twelve Data → OpenFIGI, majd FMP (2-es kvótaköltség) → AV', async () => {
    const { sources, calls, consume } = setup({ td: false });
    await sources.searchInstruments('SAP');
    expect(calls).toEqual(['openfigi.search', 'fmp.search', 'av.search']);
    expect(consume).toHaveBeenCalledWith('fmp', 2);
  });

  it('mergeCandidates: hiányzó mezők pótlása, meglévő megtartása, új jelöltek a végére', () => {
    const merged = mergeCandidates(
      [candidate({ isin: 'DE0007164600' }), candidate({ symbol: '1SAP', exchangeMic: 'XMIL' })],
      [
        candidate({ tradingCurrency: currencyCode('EUR'), isin: 'XX0000000000' }),
        candidate({ exchangeMic: 'XBUD', tradingCurrency: currencyCode('HUF') }),
      ],
    );
    expect(merged.map((c) => [c.exchangeMic, c.symbol, c.tradingCurrency, c.isin])).toEqual([
      ['XETR', 'SAP', 'EUR', 'DE0007164600'],
      ['XMIL', '1SAP', null, null],
      ['XBUD', 'SAP', 'HUF', null],
    ]);
  });
});

describe('DataSources – piaci adat', () => {
  it('USA-ár: FMP → Twelve Data (az FMP NOT_FOUND-ja után); naplózva a jegyzéssel', async () => {
    const { sources, calls, logs } = setup();
    const result = await sources.latestQuote(
      listing('XNAS', { fmp: 'AAPL', twelve_data: 'AAPL', alpha_vantage: 'AAPL' }),
    );
    expect(calls).toEqual(['fmp.quote', 'td.quote']);
    expect(result.ok && result.provenance.providerId).toBe('twelve_data');
    expect(
      logs.map((entry) => [entry.providerId, entry.status, entry.listingId, entry.capability]),
    ).toEqual([
      ['fmp', 'not_found', 'l-1', 'quote'],
      ['twelve_data', 'success', 'l-1', 'quote'],
    ]);
  });

  it('nem USA-ár és -osztalék: csak Alpha Vantage; szimbólum nélkül a szolgáltató kimarad (UNSUPPORTED)', async () => {
    const { sources, calls } = setup();
    await sources.latestQuote(
      listing('XETR', { alpha_vantage: 'SAP.DEX', twelve_data: 'SAP:XETR' }),
    );
    await sources.dividends(listing('XETR', { alpha_vantage: 'SAP.DEX' }));
    expect(calls).toEqual(['av.quote', 'av.dividends']);
    const noSymbol = await sources.latestQuote(listing('XBUD', { twelve_data: 'OTP:XBUD' }));
    expect(!noSymbol.ok && noSymbol.error.code).toBe('UNSUPPORTED');
  });

  it('idősor: USA napi → FMP; heti → csak AV', async () => {
    const { sources, calls } = setup();
    const us = listing('XNAS', { fmp: 'AAPL', alpha_vantage: 'AAPL' });
    await sources.priceHistory(us, { from: '2026-01-01', to: '2026-12-01', interval: '1d' });
    await sources.priceHistory(us, { from: '2000-01-01', to: '2026-12-01', interval: '1wk' });
    expect(calls).toEqual(['fmp.history', 'av.history']);
  });
});

describe('DataSources – kimutatás, azonosítás, deviza', () => {
  const instrument = (
    identifiers: { idType: 'CIK' | 'LEI'; value: string }[],
    mic: string,
    symbols: Record<string, string>,
  ) => ({
    instrumentId: 'i-1',
    identifiers,
    listing: listing(mic, symbols),
  });

  it('CIK-kel a SEC az első; LEI nélkül az ESEF kimarad', async () => {
    const { sources, calls } = setup();
    const result = await sources.statements(
      instrument([{ idType: 'CIK', value: '0000320193' }], 'XNAS', { fmp: 'AAPL' }),
      { periodTypes: ['FY'], limit: 5 },
    );
    expect(calls).toEqual(['sec.statements']);
    expect(result.ok && result.provenance.providerId).toBe('sec_edgar');
  });

  it('csak LEI (EU): filings.xbrl.org, kvótaköltség 1 + a jelentések száma; az FMP/AV csak USA-ban', async () => {
    const { sources, calls, consume } = setup();
    await sources.statements(
      instrument([{ idType: 'LEI', value: '529900W3MOO00A18X956' }], 'XBUD', {
        alpha_vantage: 'X',
      }),
      { periodTypes: ['FY', 'Q'], limit: 10 },
    );
    expect(calls).toEqual(['xbrl.statements']);
    expect(consume).toHaveBeenCalledWith('xbrl_filings', 5);
  });

  it('azonosító nélküli USA-részvény: FMP (3 × időszaktípus kvóta)', async () => {
    const { sources, calls, consume } = setup();
    await sources.statements(instrument([], 'XNAS', { fmp: 'AAPL', alpha_vantage: 'AAPL' }), {
      periodTypes: ['FY', 'Q'],
      limit: 4,
    });
    expect(calls).toEqual(['fmp.statements']);
    expect(consume).toHaveBeenCalledWith('fmp', 6);
  });

  it('CIK (SEC) és LEI (GLEIF) keresés; deviza ECB → MNB tartalék ugyanazzal az azonosítóval', async () => {
    const { sources, calls } = setup();
    expect((await sources.findCompanyIdentity('AAPL')).ok).toBe(true);
    expect((await sources.findLei({ isin: 'HU0000061726', name: 'OTP Bank Nyrt.' })).ok).toBe(true);
    const fx = await sources.fxRates(currencyCode('EUR'), [currencyCode('HUF')]);
    expect(fx.ok).toBe(true);
    expect(calls).toEqual(['sec.directory', 'gleif.lei', 'frankfurter.ecb', 'frankfurter.mnb']);
  });

  it('SEC User-Agent nélkül a CIK-keresés UNSUPPORTED', async () => {
    const { sources, calls } = setup({ sec: false });
    expect(await sources.findCompanyIdentity('AAPL')).toMatchObject({
      ok: false,
      error: { code: 'UNSUPPORTED' },
    });
    expect(calls).toEqual([]);
  });
});

describe('deriveProviderSymbols', () => {
  it('USA: a ticker mindenhol; Xetra: AV utótag + TD MIC; ismeretlen utótagú tőzsde: csak TD', async () => {
    expect(deriveProviderSymbols('XNAS', 'AAPL', EXCHANGE_CODES)).toEqual({
      alpha_vantage: 'AAPL',
      twelve_data: 'AAPL',
      fmp: 'AAPL',
    });
    expect(deriveProviderSymbols('XETR', 'SAP', EXCHANGE_CODES)).toEqual({
      twelve_data: 'SAP:XETR',
      alpha_vantage: 'SAP.DEX',
    });
    expect(deriveProviderSymbols('XBUD', 'OTP', EXCHANGE_CODES)).toEqual({
      twelve_data: 'OTP:XBUD',
    });
    expect(deriveProviderSymbols('XNAS', '  ', EXCHANGE_CODES)).toEqual({});
  });
});

describe('mostCommonSymbol', () => {
  it('a leggyakoribb ticker; egyenlőségnél a betűrendben első; üresen null', () => {
    expect(
      mostCommonSymbol([
        candidate({ symbol: 'SAP' }),
        candidate({ symbol: '1SAP' }),
        candidate({ symbol: 'SAP' }),
      ]),
    ).toBe('SAP');
    expect(mostCommonSymbol([candidate({ symbol: 'B' }), candidate({ symbol: 'A' })])).toBe('A');
    expect(mostCommonSymbol([])).toBeNull();
  });
});
