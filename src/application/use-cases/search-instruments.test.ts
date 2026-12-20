import { describe, expect, it } from 'vitest';
import { ValidationError } from '@/application/errors';
import type { InstrumentCandidate } from '@/application/ports/instrument-search-provider';
import { currencyCode } from '@/domain/shared/currency';
import { makeSearchInstruments } from './search-instruments';
import { createFakeDataSources, createMemoryRepositories, fail, ok } from './test-fixtures';

const candidate = (overrides: Partial<InstrumentCandidate> = {}): InstrumentCandidate => ({
  name: 'SAP SE',
  symbol: 'SAP',
  exchangeMic: 'XETR',
  tradingCurrency: currencyCode('EUR'),
  instrumentType: 'stock',
  isin: null,
  figi: null,
  shareClassFigi: null,
  providerSymbol: 'SAP:XETR',
  ...overrides,
});

async function seedListing(
  repos: ReturnType<typeof createMemoryRepositories>,
  symbol: string,
  mic = 'XETR',
) {
  const instrumentId = await repos.instruments.create({
    instrumentType: 'stock',
    name: `${symbol} AG`,
    countryCode: null,
    providerId: 'fake',
    fetchedAt: '2026-12-20T10:00:00.000Z',
    quality: 'B',
  });
  return repos.listings.upsert({
    instrumentId,
    exchangeMic: mic,
    symbol,
    tradingCurrency: currencyCode('EUR'),
    figi: null,
    isPrimary: true,
  });
}

describe('SearchInstruments', () => {
  it.each(['', '   ', 'x'.repeat(65)])(
    'érvénytelen keresőszó (%j) → ValidationError magyar üzenettel',
    async (query) => {
      const repos = createMemoryRepositories();
      const search = makeSearchInstruments({
        listings: repos.listings,
        dataSources: createFakeDataSources(),
      });
      await expect(search.execute(query)).rejects.toThrow(ValidationError);
      await expect(search.execute(query)).rejects.toThrow(
        'A keresett kifejezés 1–64 karakter lehet.',
      );
    },
  );

  it('elég helyi találat (≥ 5) → a szolgáltatókat nem kérdezi (kvótakímélés)', async () => {
    const repos = createMemoryRepositories();
    for (const symbol of ['SAPA', 'SAPB', 'SAPC', 'SAPD', 'SAPE']) await seedListing(repos, symbol);
    const dataSources = createFakeDataSources();

    const result = await makeSearchInstruments({ listings: repos.listings, dataSources }).execute(
      'sap',
    );

    expect(result.remote).toBe('skipped');
    expect(result.hits).toHaveLength(5);
    expect(result.hits.every((hit) => hit.source === 'stored' && !hit.addable)).toBe(true);
    expect(dataSources.searchInstruments).not.toHaveBeenCalled();
  });

  it('kevés helyi találat → szolgáltatói jelöltek; a már tárolt jegyzés nem ismétlődik; pénznem nélkül nem hozzáadható', async () => {
    const repos = createMemoryRepositories();
    const storedId = await seedListing(repos, 'SAP');
    const dataSources = createFakeDataSources({
      searchInstruments: async () =>
        ok(
          [
            candidate(),
            candidate({
              exchangeMic: 'XBUD',
              tradingCurrency: currencyCode('HUF'),
              isin: 'DE0007164600',
            }),
            candidate({ exchangeMic: 'XMIL', symbol: '1SAP', tradingCurrency: null }),
            candidate({ exchangeMic: null, symbol: 'SAPGF', tradingCurrency: currencyCode('USD') }),
          ],
          'twelve_data',
        ),
    });

    const result = await makeSearchInstruments({ listings: repos.listings, dataSources }).execute(
      'SAP',
    );

    expect(result.remote).toBe('used');
    expect(result.remoteProviderId).toBe('twelve_data');
    expect(
      result.hits.map((hit) => [hit.source, hit.exchangeMic, hit.symbol, hit.addable]),
    ).toEqual([
      ['stored', 'XETR', 'SAP', false],
      ['provider', 'XBUD', 'SAP', true],
      ['provider', 'XMIL', '1SAP', false],
      ['provider', null, 'SAPGF', false],
    ]);
    expect(result.hits[0]).toMatchObject({
      listingId: storedId,
      exchangeName: 'Xetra (Deutsche Börse)',
    });
    expect(result.hits[1]).toMatchObject({ isin: 'DE0007164600', listingId: null });
  });

  it.each([
    ['NOT_FOUND', 'not_found'],
    ['QUOTA_EXHAUSTED', 'quota_exhausted'],
    ['TIMEOUT', 'failed'],
  ] as const)(
    'szolgáltatói %s → remote: %s, a helyi találatok megmaradnak',
    async (code, remote) => {
      const repos = createMemoryRepositories();
      await seedListing(repos, 'OTP', 'XBUD');
      const dataSources = createFakeDataSources({ searchInstruments: async () => fail(code) });
      const result = await makeSearchInstruments({ listings: repos.listings, dataSources }).execute(
        'OTP',
      );
      expect(result).toMatchObject({ remote, remoteProviderId: null });
      expect(result.hits).toHaveLength(1);
    },
  );

  it('legfeljebb 30 találat; a megszakító jel továbbmegy', async () => {
    const repos = createMemoryRepositories();
    const many = Array.from({ length: 40 }, (_, index) => candidate({ symbol: `S${index}` }));
    const dataSources = createFakeDataSources({ searchInstruments: async () => ok(many) });
    const controller = new AbortController();
    const result = await makeSearchInstruments({ listings: repos.listings, dataSources }).execute(
      'S',
      controller.signal,
    );
    expect(result.hits).toHaveLength(30);
    expect(dataSources.searchInstruments).toHaveBeenCalledWith('S', controller.signal);
  });
});
