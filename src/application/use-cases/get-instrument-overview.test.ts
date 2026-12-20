import { describe, expect, it } from 'vitest';
import type { NormalizedStatementPeriod } from '@/application/ports/financial-statements-provider';
import { currencyCode } from '@/domain/shared/currency';
import { dec } from '@/domain/shared/decimal';
import { makeGetInstrumentOverview } from './get-instrument-overview';
import { createMemoryRepositories, provenance } from './test-fixtures';

const period = (
  overrides: Partial<NormalizedStatementPeriod['incomeStatement']>,
): NormalizedStatementPeriod => ({
  period: {
    type: 'FY',
    fiscalPeriod: 'FY',
    fiscalYear: 2025,
    startDate: null,
    endDate: '2025-12-31',
  },
  currency: currencyCode('HUF'),
  accountingStandard: 'IFRS',
  sourceRef: null,
  filedAt: null,
  isRestated: true,
  lineSources: {},
  incomeStatement: {
    revenue: null,
    net_income: dec('1146325000000'),
    net_income_attributable_parent: null,
    ...overrides,
  },
  balanceSheet: { total_assets: dec('45427144000000') },
  cashFlow: {},
});

describe('GetInstrumentOverview', () => {
  it('ismeretlen instrumentum → null', async () => {
    const repos = createMemoryRepositories();
    expect(await makeGetInstrumentOverview(repos).execute('nope')).toBeNull();
  });

  it('jegyzések árral (pontos szöveg), az idősor utolsó napja, a legjobb forrás éves kimutatásai', async () => {
    const repos = createMemoryRepositories();
    const id = await repos.instruments.create({
      instrumentType: 'stock',
      name: 'OTP Bank Nyrt.',
      countryCode: null,
      providerId: 'fake',
      fetchedAt: '',
      quality: 'B',
    });
    await repos.instruments.addIdentifiers(id, [{ idType: 'ISIN', value: 'HU0000061726' }]);
    const listingId = await repos.listings.upsert({
      instrumentId: id,
      exchangeMic: 'XBUD',
      symbol: 'OTP',
      tradingCurrency: currencyCode('HUF'),
      figi: null,
      isPrimary: true,
    });
    await repos.marketData.upsertQuote(
      listingId,
      {
        price: dec('29800.123456789'),
        previousClose: null,
        currency: currencyCode('HUF'),
        quoteTime: '2026-12-18T16:00:00.000Z',
        delay: 'end_of_day',
      },
      provenance('alpha_vantage'),
    );
    repos.state.latestPriceDates.set(`${listingId}|1d`, '2026-12-18');
    repos.statements.get = async () => [
      {
        providerId: 'xbrl_filings',
        quality: 'A',
        fetchedAt: '2026-12-20T10:00:00.000Z',
        statements: { periods: [period({})] },
      },
      {
        providerId: 'alpha_vantage',
        quality: 'B',
        fetchedAt: '2026-12-20T10:00:00.000Z',
        statements: { periods: [] },
      },
    ];

    const overview = await makeGetInstrumentOverview(repos).execute(id);

    expect(overview?.instrument).toMatchObject({
      name: 'OTP Bank Nyrt.',
      instrumentType: 'stock',
      identifiers: [{ idType: 'ISIN', value: 'HU0000061726' }],
    });
    expect(overview?.listings[0]).toMatchObject({
      exchangeMic: 'XBUD',
      exchangeName: 'Budapesti Értéktőzsde',
      latestDailyPriceDate: '2026-12-18',
      quote: { price: '29800.123456789', previousClose: null, providerId: 'alpha_vantage' },
    });
    expect(overview?.annualStatements).toMatchObject({
      providerId: 'xbrl_filings',
      quality: 'A',
      periods: [
        {
          fiscalYear: 2025,
          revenue: null,
          netIncome: '1146325000000',
          totalAssets: '45427144000000',
          isRestated: true,
        },
      ],
    });
  });

  it('a tulajdonosokra jutó eredmény elsőbbséget kap; kimutatás és ár nélkül null', async () => {
    const repos = createMemoryRepositories();
    const id = await repos.instruments.create({
      instrumentType: 'etf',
      name: 'ETF',
      countryCode: null,
      providerId: 'fake',
      fetchedAt: '',
      quality: 'B',
    });
    await repos.listings.upsert({
      instrumentId: id,
      exchangeMic: 'XETR',
      symbol: 'VWCE',
      tradingCurrency: currencyCode('EUR'),
      figi: null,
      isPrimary: true,
    });
    const overview = await makeGetInstrumentOverview(repos).execute(id);
    expect(overview?.listings[0]?.quote).toBeNull();
    expect(overview?.annualStatements).toBeNull();

    repos.statements.get = async () => [
      {
        providerId: 'sec_edgar',
        quality: 'A',
        fetchedAt: '2026-12-20T10:00:00.000Z',
        statements: { periods: [period({ net_income_attributable_parent: dec('5') })] },
      },
    ];
    expect(
      (await makeGetInstrumentOverview(repos).execute(id))?.annualStatements?.periods[0]?.netIncome,
    ).toBe('5');
  });
});
