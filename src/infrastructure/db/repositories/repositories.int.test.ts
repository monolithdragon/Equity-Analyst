import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { NormalizedStatements } from '@/application/ports/financial-statements-provider';
import type { PriceBar } from '@/application/ports/market-data-provider';
import { currencyCode } from '@/domain/shared/currency';
import type { Provenance } from '@/domain/shared/data-point';
import { dec } from '@/domain/shared/decimal';
import type { Database } from '@/infrastructure/db/database.types';
import { createFxRateRepository } from './fx-repository';
import { createInstrumentRepository } from './instrument-repository';
import { createListingRepository } from './listing-repository';
import { createMarketDataRepository } from './market-data-repository';
import { createProviderStatusRepository } from './provider-status-repository';
import { createSplitRepository } from './split-repository';
import {
  createStatementRepository,
  STATEMENT_TABLES,
  statementLines,
} from './statement-repository';

/**
 * Integrációs teszt a HELYI Supabase ellen (npm run test:int). Egyedi, ideiglenes tesztadatot ír, és a végén
 * törli (az instrumentum törlése kaszkádol: jegyzés, szolgáltatói szimbólum, ár, osztalék, kimutatás, azonosító).
 */
const url = process.env.INTEGRATION_SUPABASE_URL;
const secretKey = process.env.INTEGRATION_SUPABASE_SECRET_KEY;
if (!url || !secretKey)
  throw new Error('Futtatás: npm run test:int (a helyi Supabase-nek futnia kell)');

const client = createClient<Database>(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const instruments = createInstrumentRepository(client);
const listings = createListingRepository(client);
const marketData = createMarketDataRepository(client);
const statements = createStatementRepository(client);
const fx = createFxRateRepository(client);
const providerStatus = createProviderStatusRepository(client);
const splits = createSplitRepository(client);

const RUN = String(Date.now()).slice(-6);
const SYMBOL = `ZZT${RUN}`;
const ISIN = `XS${RUN}0000${RUN.slice(0, 1)}`.slice(0, 11) + '9';
const HUF = currencyCode('HUF');
const FETCHED_AT = '2026-12-19T12:00:00.000Z';
/** 1990-es dátumok: a valódi Frankfurter-adattal (1999-től) nem ütközhetnek. */
const FX_DATE = '1990-01-05';

const provenance = (providerId: string, quality: Provenance['quality'] = 'B'): Provenance => ({
  providerId,
  fetchedAt: FETCHED_AT,
  delay: 'end_of_day',
  quality,
  sourceRef: `test:${RUN}`,
});

let instrumentId = '';
let listingId = '';

beforeAll(async () => {
  instrumentId = await instruments.create({
    instrumentType: 'stock',
    name: `ZZ Integrációs 100% Teszt_${RUN} Nyrt.`,
    countryCode: 'HU',
    providerId: 'openfigi',
    fetchedAt: FETCHED_AT,
    quality: 'B',
  });
  listingId = await listings.upsert({
    instrumentId,
    exchangeMic: 'XBUD',
    symbol: SYMBOL,
    tradingCurrency: HUF,
    figi: null,
    isPrimary: true,
  });
});

afterAll(async () => {
  if (instrumentId) await client.from('instruments').delete().eq('id', instrumentId);
  await client.from('fx_rates').delete().eq('source_ref', `test:${RUN}`);
  await client.from('data_update_logs').delete().eq('operation', `int-test-${RUN}`);
  await client.from('provider_quota_usage').delete().eq('window_start', '1990-01-02T00:00:00.000Z');
});

describe('instrument-repository', () => {
  it('azonosítók: hozzáadás, keresés, ismétlés nélkül; findById az azonosítókkal', async () => {
    await instruments.addIdentifiers(instrumentId, [{ idType: 'ISIN', value: ISIN }]);
    await instruments.addIdentifiers(instrumentId, [{ idType: 'ISIN', value: ISIN }]);
    expect(await instruments.findIdByIdentifier({ idType: 'ISIN', value: ISIN })).toBe(
      instrumentId,
    );
    expect(
      await instruments.findIdByIdentifier({ idType: 'ISIN', value: 'XS0000000009' }),
    ).toBeNull();
    const stored = await instruments.findById(instrumentId);
    expect(stored).toMatchObject({
      instrumentType: 'stock',
      countryCode: 'HU',
      identifiers: [{ idType: 'ISIN', value: ISIN }],
    });
  });
});

describe('listing-repository', () => {
  it('upsert idempotens; a jegyzés a tőzsde nevével és a szolgáltatói szimbólumokkal jön vissza', async () => {
    const again = await listings.upsert({
      instrumentId,
      exchangeMic: 'XBUD',
      symbol: SYMBOL,
      tradingCurrency: HUF,
      figi: null,
      isPrimary: true,
    });
    expect(again).toBe(listingId);
    await listings.upsertProviderSymbol(listingId, 'twelve_data', `${SYMBOL}:XBUD`);
    await listings.upsertProviderSymbol(listingId, 'twelve_data', `${SYMBOL}:XBUD`);

    const stored = await listings.findByExchangeSymbol('XBUD', SYMBOL);
    expect(stored).toMatchObject({
      id: listingId,
      instrumentId,
      exchangeMic: 'XBUD',
      exchangeName: 'Budapesti Értéktőzsde',
      tradingCurrency: 'HUF',
      isPrimary: true,
      providerSymbols: { twelve_data: `${SYMBOL}:XBUD` },
    });
    expect((await listings.findByInstrument(instrumentId)).map((l) => l.id)).toEqual([listingId]);
  });

  it('helyi keresés: ticker-előtag és névrész; a % és _ szó szerint értendő', async () => {
    expect((await listings.search(SYMBOL.toLowerCase(), 10)).map((l) => l.id)).toContain(listingId);
    expect((await listings.search(`100% Teszt_${RUN}`, 10)).map((l) => l.id)).toEqual([listingId]);
    expect((await listings.search(`10_% Teszt%${RUN}`, 10)).map((l) => l.id)).not.toContain(
      listingId,
    );
  });
});

describe('market-data-repository', () => {
  it('árfolyam: 30+ értékes jegy pontosan vissza (::text), a minőség a szolgáltatóé', async () => {
    const price = dec('123456789012.123456789012345678901234');
    await marketData.upsertQuote(
      listingId,
      {
        price,
        previousClose: null,
        currency: HUF,
        quoteTime: '2026-12-18T16:00:00.000Z',
        delay: 'end_of_day',
      },
      provenance('twelve_data'),
    );
    const stored = await marketData.getQuote(listingId);
    expect(stored?.quote.price.toFixed()).toBe('123456789012.123456789012345678901234');
    expect(stored?.quote.previousClose).toBeNull();
    expect(stored?.provenance).toMatchObject({
      providerId: 'twelve_data',
      quality: 'B',
      asOf: '2026-12-18',
    });
  });

  it('idősor: 1200 nap írás (darabolva) és olvasás (lapozva, mert a PostgREST 1000 sort ad egyszerre)', async () => {
    const start = Date.parse('2020-01-01T00:00:00Z');
    const bars: PriceBar[] = Array.from({ length: 1200 }, (_, index) => ({
      date: new Date(start + index * 86_400_000).toISOString().slice(0, 10),
      open: null,
      high: null,
      low: null,
      close: dec(`${1000 + index}.0001`),
      adjustedClose: null,
      volume: dec('42'),
    }));
    await marketData.upsertPriceBars(listingId, '1d', HUF, bars, provenance('alpha_vantage'));
    await marketData.upsertPriceBars(
      listingId,
      '1d',
      HUF,
      bars.slice(0, 10),
      provenance('alpha_vantage'),
    );

    const stored = await marketData.getPriceBars(listingId, {
      from: '2020-01-01',
      to: '2030-12-31',
      interval: '1d',
    });
    expect(stored).toHaveLength(1200);
    expect(stored[0]).toMatchObject({
      date: '2020-01-01',
      open: null,
      currency: 'HUF',
      providerId: 'alpha_vantage',
    });
    expect(stored[1199]?.close.toFixed()).toBe('2199.0001');
    expect(await marketData.getLatestPriceDate(listingId, '1d')).toBe(bars[1199]?.date);
    expect(await marketData.getLatestPriceDate(listingId, '1wk')).toBeNull();
  });

  it('osztalék: upsert és olvasás pontos összeggel', async () => {
    await marketData.upsertDividends(
      listingId,
      [
        {
          exDate: '2026-06-01',
          payDate: null,
          amount: dec('371.5'),
          currency: HUF,
          dividendType: 'regular',
        },
      ],
      provenance('alpha_vantage'),
    );
    const stored = await marketData.getDividends(listingId);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      exDate: '2026-06-01',
      payDate: null,
      currency: 'HUF',
      dividendType: 'regular',
    });
    expect(stored[0]?.amount.toFixed()).toBe('371.5');
    expect(await marketData.getDividendsFetchedAt(listingId)).toBe(FETCHED_AT);
  });
});

describe('split-repository', () => {
  it('lekérés előtt ismeretlen (null); 0 eseménnyel is rögzül a lekérés; események időrendben, pontos aránnyal', async () => {
    expect(await splits.getFetchedAt(instrumentId)).toBeNull();
    await splits.save(instrumentId, [], provenance('alpha_vantage'));
    expect(await splits.getFetchedAt(instrumentId)).toBe(FETCHED_AT);
    expect(await splits.get(instrumentId)).toEqual([]);
    await splits.save(
      instrumentId,
      [
        { effectiveDate: '2020-08-31', ratioFrom: dec('1'), ratioTo: dec('4') },
        { effectiveDate: '2014-06-09', ratioFrom: dec('1'), ratioTo: dec('7') },
        { effectiveDate: '2021-11-04', ratioFrom: dec('1'), ratioTo: dec('1.0460') },
      ],
      provenance('alpha_vantage'),
    );
    const stored = await splits.get(instrumentId);
    expect(stored.map((event) => [event.effectiveDate, event.ratioTo.toFixed()])).toEqual([
      ['2014-06-09', '7'],
      ['2020-08-31', '4'],
      ['2021-11-04', '1.046'],
    ]);
  });
});

describe('statement-repository', () => {
  it('a közös sorlista MINDEN sora létező oszlop: minden sort kitöltve oda-vissza pontosan', async () => {
    const values = (statement: 'incomeStatement' | 'balanceSheet' | 'cashFlow', base: number) =>
      Object.fromEntries(
        statementLines(statement).map((line, index) => [line, dec(`${base + index}.25`)]),
      );
    const input: NormalizedStatements = {
      periods: [
        {
          period: {
            type: 'FY',
            fiscalPeriod: 'FY',
            fiscalYear: 2025,
            startDate: '2025-01-01',
            endDate: '2025-12-31',
          },
          currency: HUF,
          accountingStandard: 'IFRS',
          sourceRef: 'sha256-test',
          filedAt: '2026-04-17',
          isRestated: true,
          lineSources: {
            revenue: 'ifrs-full:Revenue',
            total_assets: 'ifrs-full:Assets',
            capital_expenditure: 'ifrs-full:X',
          },
          incomeStatement: values('incomeStatement', 1000),
          balanceSheet: values('balanceSheet', 2000),
          cashFlow: values('cashFlow', 3000),
        },
      ],
    };

    await statements.upsert(instrumentId, input, provenance('xbrl_filings', 'A'));
    await statements.upsert(instrumentId, input, provenance('xbrl_filings', 'A'));
    const [stored] = await statements.get(instrumentId, 'FY', 5);

    expect(stored).toMatchObject({
      providerId: 'xbrl_filings',
      quality: 'A',
      fetchedAt: FETCHED_AT,
    });
    const period = stored?.statements.periods[0];
    expect(period).toMatchObject({
      period: input.periods[0]?.period,
      currency: 'HUF',
      accountingStandard: 'IFRS',
      sourceRef: 'sha256-test',
      filedAt: '2026-04-17',
      isRestated: true,
      lineSources: input.periods[0]?.lineSources,
    });
    for (const statement of ['incomeStatement', 'balanceSheet', 'cashFlow'] as const) {
      for (const line of statementLines(statement)) {
        expect(period?.[statement][line]?.toFixed(), `${STATEMENT_TABLES[statement]}.${line}`).toBe(
          input.periods[0]?.[statement][line]?.toFixed(),
        );
      }
    }
    expect(await statements.getLatestFetchedAt(instrumentId)).toBe(FETCHED_AT);
  });

  it('üres kimutatás (pl. a forrás nem ad mérleget) nem hoz létre sort; a hiányzó sor null marad', async () => {
    const empty = (statement: 'incomeStatement' | 'balanceSheet' | 'cashFlow') =>
      Object.fromEntries(statementLines(statement).map((line) => [line, null]));
    await statements.upsert(
      instrumentId,
      {
        periods: [
          {
            period: {
              type: 'FY',
              fiscalPeriod: 'FY',
              fiscalYear: 2024,
              startDate: null,
              endDate: '2024-12-31',
            },
            currency: HUF,
            accountingStandard: 'UNKNOWN',
            sourceRef: null,
            filedAt: null,
            isRestated: false,
            lineSources: {},
            incomeStatement: { ...empty('incomeStatement'), revenue: dec('5') },
            balanceSheet: empty('balanceSheet'),
            cashFlow: empty('cashFlow'),
          },
        ],
      },
      provenance('alpha_vantage'),
    );
    const { count } = await client
      .from('balance_sheets')
      .select('id', { count: 'exact', head: true })
      .eq('instrument_id', instrumentId)
      .eq('provider_id', 'alpha_vantage');
    expect(count).toBe(0);
    const avStored = (await statements.get(instrumentId, 'FY', 5)).find(
      (entry) => entry.providerId === 'alpha_vantage',
    );
    expect(avStored?.statements.periods[0]?.incomeStatement.revenue?.toFixed()).toBe('5');
    expect(avStored?.statements.periods[0]?.balanceSheet.total_assets).toBeNull();
    expect(avStored?.statements.periods[0]?.period.startDate).toBeNull();
  });
});

describe('fx-repository', () => {
  it('upsert és a napon / legfeljebb N nappal korábban érvényes árfolyam', async () => {
    await fx.upsert(
      [{ base: currencyCode('EUR'), quote: HUF, rateDate: FX_DATE, rate: dec('365.700000000001') }],
      provenance('frankfurter', 'A'),
    );
    const found = await fx.findOnOrBefore(currencyCode('EUR'), HUF, '1990-01-07', 5);
    expect(found?.rate.toFixed()).toBe('365.700000000001');
    expect(found).toMatchObject({ rateDate: FX_DATE, providerId: 'frankfurter' });
    expect(await fx.findOnOrBefore(currencyCode('EUR'), HUF, '1990-01-07', 1)).toBeNull();
    expect(await fx.findOnOrBefore(currencyCode('EUR'), HUF, '1990-01-04', 5)).toBeNull();
  });
});

describe('provider-status-repository', () => {
  it('szolgáltatók a prioritás sorrendjében; napi felhasználás egy napra; utolsó siker és utolsó hiba', async () => {
    const providers = await providerStatus.listProviders();
    expect(providers.map((provider) => provider.id)).toEqual([
      'sec_edgar',
      'xbrl_filings',
      'openfigi',
      'gleif',
      'frankfurter',
      'twelve_data',
      'fmp',
      'alpha_vantage',
    ]);
    expect(providers.find((provider) => provider.id === 'alpha_vantage')).toMatchObject({
      dailyLimit: 25,
      requiresApiKey: true,
    });

    const day = '1990-01-02T00:00:00.000Z';
    await client
      .from('provider_quota_usage')
      .insert({ provider_id: 'gleif', window_type: 'day', window_start: day, used: 7 });
    expect(await providerStatus.getDailyUsage(day)).toEqual({ gleif: 7 });

    const operation = `int-test-${RUN}`;
    await client.from('data_update_logs').insert([
      {
        provider_id: 'gleif',
        capability: 'identify',
        operation,
        status: 'success',
        requested_at: '2099-01-01T00:00:00.000Z',
      },
      {
        provider_id: 'gleif',
        capability: 'identify',
        operation,
        status: 'rate_limited',
        error_code: 'RATE_LIMITED',
        http_status: 429,
        requested_at: '2099-01-02T00:00:00.000Z',
      },
      {
        provider_id: 'gleif',
        capability: 'identify',
        operation,
        status: 'failed',
        error_code: 'TIMEOUT',
        requested_at: '2098-12-31T00:00:00.000Z',
      },
    ]);
    const events = await providerStatus.getLastEvents();
    expect(events.gleif?.lastSuccess).toMatchObject({
      status: 'success',
      requestedAt: '2099-01-01T00:00:00.000Z',
    });
    expect(events.gleif?.lastError).toMatchObject({
      errorCode: 'RATE_LIMITED',
      httpStatus: 429,
      requestedAt: '2099-01-02T00:00:00.000Z',
    });
  });
});
