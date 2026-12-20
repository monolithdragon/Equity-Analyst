import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Clock } from '@/application/ports/clock';
import type { ProviderInstrumentRef, ProviderListingRef } from '@/application/ports/provider-refs';
import { currencyCode } from '@/domain/shared/currency';
import type { fetchJson as FetchJson, FetchJsonResult } from '@/infrastructure/http/fetch-json';
import { createAlphaVantageProvider } from './adapter';

/**
 * Fixture-ök: az Alpha Vantage valódi válaszai – a T-06-01 saját kulcsos lekérései (SAP, VWCE, OTP, CSPX, 7203,
 * AAPL, SPY; 2026-12-19) és a dokumentáció nyilvános `demo` kulcsos IBM-példái (kimutatások). Rövidítve (heti
 * idősor 60 hét, kimutatás 5/3 év + 8/4 negyedév, ETF 25 tétel), az értékek változatlanok. Az elvárt értékeket
 * független Python-számítás adta (a migráció tőzsdekód-táblájával).
 */
const ROOT = process.cwd();
const FIXTURES = join(ROOT, 'src/infrastructure/providers/alpha-vantage/__fixtures__');
const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8'));

const EXCHANGE_CODES: ReadonlyMap<string, string> = new Map(
  [
    ...readFileSync(
      join(ROOT, 'supabase/migrations/20261219175555_market_data.sql'),
      'utf8',
    ).matchAll(/\('alpha_vantage', '([A-Z]+)', '([A-Z]{4})'\)/g),
  ].map((match) => [match[1], match[2]]),
);

const API_KEY = 'TEST-AV-KEY';
const clock: Clock = { now: () => new Date('2026-12-19T22:00:00.000Z') };
const ok = (json: unknown): FetchJsonResult => ({ ok: true, status: 200, json });

type Routes = Readonly<Record<string, FetchJsonResult>>;

/** Útvonal: `FÜGGVÉNY` vagy `FÜGGVÉNY:szimbólum/kulcsszó` → válasz. */
function setup(routes: Routes, apiKey = API_KEY) {
  let fakeNow = 0;
  const sleep = vi.fn(async (ms: number) => {
    fakeNow += ms;
  });
  const fetchJson = vi.fn<typeof FetchJson>(async (url) => {
    const params = new URL(String(url)).searchParams;
    const fn = params.get('function') ?? '';
    const subject = params.get('symbol') ?? params.get('keywords') ?? '';
    return (
      routes[`${fn}:${subject}`] ?? routes[fn] ?? { ok: false, error: 'NOT_FOUND', status: 404 }
    );
  });
  const provider = createAlphaVantageProvider({
    apiKey,
    clock,
    exchangeCodes: EXCHANGE_CODES,
    fetchJson,
    now: () => fakeNow,
    sleep,
  });
  const urls = () => fetchJson.mock.calls.map(([url]) => new URL(String(url)));
  return { provider, fetchJson, sleep, urls };
}

const listing = (
  providerSymbol: string,
  currency = 'EUR',
  exchangeMic = 'XETR',
): ProviderListingRef => ({
  listingId: 'l-1',
  providerId: 'alpha_vantage',
  providerSymbol,
  exchangeMic,
  tradingCurrency: currencyCode(currency),
});

const symbolRef = (identifier: string): ProviderInstrumentRef => ({
  instrumentId: 'i-1',
  providerId: 'alpha_vantage',
  identifierType: 'SYMBOL',
  identifier,
});

const value = (dec: { toFixed(): string } | null | undefined) => dec?.toFixed() ?? null;

describe('Alpha Vantage – keresés (SYMBOL_SEARCH)', () => {
  it('SAP: utótag → MIC; USA-jegyzés MIC nélkül; a Mutual Fund és az ismeretlen utótag (.SAO) kimarad', async () => {
    const { provider, urls } = setup({ SYMBOL_SEARCH: ok(fixture('search-sap')) });

    const result = await provider.search(' SAP ');

    expect(urls()[0]?.searchParams.get('keywords')).toBe('SAP');
    expect(
      result.ok &&
        result.data.map((c) => [
          c.providerSymbol,
          c.exchangeMic,
          c.tradingCurrency,
          c.instrumentType,
        ]),
    ).toEqual([
      ['SAP', null, 'USD', 'stock'],
      ['SAPH', null, 'USD', 'etf'],
      ['SAP.FRK', 'XFRA', 'EUR', 'stock'],
      ['SAPGF', null, 'USD', 'stock'],
      ['SAP.DEX', 'XETR', 'EUR', 'stock'],
      ['SAP.TRT', 'XTSE', 'CAD', 'stock'],
      ['SAPA.FRK', 'XFRA', 'EUR', 'stock'],
      ['SAPE.LON', 'XLON', 'EUR', 'etf'],
    ]);
    expect(result.ok && result.data.find((c) => c.providerSymbol === 'SAP.DEX')).toMatchObject({
      symbol: 'SAP',
      name: 'SAP SE',
    });
    expect(result.ok && result.provenance).toMatchObject({
      providerId: 'alpha_vantage',
      quality: 'B',
      sourceRef: 'alpha_vantage:SYMBOL_SEARCH',
    });
  });

  it('VWCE: a xetrás jegyzés itt megvan (az OpenFIGI-ből hiányzik)', async () => {
    const { provider } = setup({ SYMBOL_SEARCH: ok(fixture('search-vwce')) });
    const result = await provider.search('VWCE');
    expect(
      result.ok && result.data.map((c) => `${c.exchangeMic}:${c.symbol}:${c.tradingCurrency}`),
    ).toEqual(['XFRA:VWCE:EUR', 'XAMS:VWCE:EUR', 'XETR:VWCE:EUR']);
  });

  it('OTP Bank: budapesti jegyzés nincs, csak OTC (USA) és londoni/frankfurti', async () => {
    const { provider } = setup({ SYMBOL_SEARCH: ok(fixture('search-otp-bank')) });
    const result = await provider.search('OTP Bank');
    expect(result.ok && result.data.some((c) => c.exchangeMic === 'XBUD')).toBe(false);
    expect(
      result.ok && result.data.find((c) => c.providerSymbol === '0M69.LON')?.tradingCurrency,
    ).toBe('HUF');
  });

  it('üres találati lista → NOT_FOUND; érvénytelen keresőszó → UNSUPPORTED HTTP nélkül', async () => {
    expect(
      await setup({ SYMBOL_SEARCH: ok({ bestMatches: [] }) }).provider.search('zzz'),
    ).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND' },
    });
    const { provider, fetchJson } = setup({});
    expect(await provider.search('  ')).toMatchObject({
      ok: false,
      error: { code: 'UNSUPPORTED' },
    });
    expect(fetchJson).not.toHaveBeenCalled();
  });
});

describe('Alpha Vantage – árfolyam és idősor', () => {
  it('GLOBAL_QUOTE SAP.DEX: napvégi ár pontos decimálissal, a pénznem a jegyzésé', async () => {
    const { provider, urls } = setup({ GLOBAL_QUOTE: ok(fixture('quote-sap-dex')) });

    const result = await provider.getLatestQuote(listing('SAP.DEX'));

    expect(urls()[0]?.searchParams.get('symbol')).toBe('SAP.DEX');
    expect(result.ok && result.data).toMatchObject({
      currency: 'EUR',
      quoteTime: '2026-12-18T00:00:00.000Z',
      delay: 'end_of_day',
    });
    expect(result.ok && value(result.data.price)).toBe('187.2');
    expect(result.ok && value(result.data.previousClose)).toBe('183.34');
    expect(result.ok && result.provenance).toMatchObject({
      asOf: '2026-12-18',
      delay: 'end_of_day',
    });
  });

  it('CSPX.LON: az USD-ben jegyzett londoni ETF ára (a pénznemet az AV nem adja → a jegyzésből)', async () => {
    const { provider } = setup({ GLOBAL_QUOTE: ok(fixture('quote-cspx-lon')) });
    const result = await provider.getLatestQuote(listing('CSPX.LON', 'USD', 'XLON'));
    expect(result.ok && [value(result.data.price), result.data.currency]).toEqual([
      '789.23',
      'USD',
    ]);
  });

  it('üres Global Quote (7203.TYO) → NOT_FOUND; más szimbólum a válaszban → INVALID_RESPONSE', async () => {
    const empty = await setup({
      GLOBAL_QUOTE: ok(fixture('quote-7203-tyo-empty')),
    }).provider.getLatestQuote(listing('7203.TYO', 'JPY', 'XTKS'));
    expect(!empty.ok && empty.error.code).toBe('NOT_FOUND');
    const other = await setup({
      GLOBAL_QUOTE: ok(fixture('quote-sap-dex')),
    }).provider.getLatestQuote(listing('CSPX.LON', 'USD'));
    expect(!other.ok && other.error.code).toBe('INVALID_RESPONSE');
  });

  it('napi idősor: csak a tartomány, időrendben; a „compact” csak 100 pontot ad (2026-08-03-tól)', async () => {
    const { provider } = setup({ TIME_SERIES_DAILY: ok(fixture('daily-sap-dex')) });

    const december = await provider.getHistoricalPrices(listing('SAP.DEX'), {
      from: '2026-12-14',
      to: '2026-12-18',
      interval: '1d',
    });
    expect(december.ok && december.data.map((bar) => bar.date)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
    ]);
    expect(december.ok && december.data.at(-1)).toMatchObject({ adjustedClose: null });
    expect(december.ok && value(december.data.at(-1)?.close)).toBe('187.2');
    expect(december.ok && value(december.data.at(-1)?.volume)).toBe('5457427');

    const longRange = await provider.getHistoricalPrices(listing('SAP.DEX'), {
      from: '2020-01-01',
      to: '2026-12-31',
      interval: '1d',
    });
    expect(longRange.ok && [longRange.data.length, longRange.data[0]?.date]).toEqual([
      100,
      '2026-08-03',
    ]);
  });

  it('heti idősor: a TIME_SERIES_WEEKLY-t hívja (a hosszú előzmény forrása)', async () => {
    const { provider, urls } = setup({ TIME_SERIES_WEEKLY: ok(fixture('weekly-sap-dex')) });
    const result = await provider.getHistoricalPrices(listing('SAP.DEX'), {
      from: '2000-01-01',
      to: '2026-12-31',
      interval: '1wk',
    });
    expect(urls()[0]?.searchParams.get('function')).toBe('TIME_SERIES_WEEKLY');
    expect(result.ok && result.data).toHaveLength(60);
    expect(result.ok && result.data.at(-1)?.date).toBe('2026-12-18');
  });

  it('idősor-hibák: hiányzó idősor-kulcs → INVALID_RESPONSE; üres tartomány → NOT_FOUND; rossz tartomány → UNSUPPORTED', async () => {
    const wrongKey = await setup({
      TIME_SERIES_MONTHLY: ok(fixture('weekly-sap-dex')),
    }).provider.getHistoricalPrices(listing('SAP.DEX'), {
      from: '2026-01-01',
      to: '2026-12-31',
      interval: '1mo',
    });
    expect(!wrongKey.ok && wrongKey.error.code).toBe('INVALID_RESPONSE');
    const empty = await setup({
      TIME_SERIES_DAILY: ok(fixture('daily-sap-dex')),
    }).provider.getHistoricalPrices(listing('SAP.DEX'), {
      from: '2010-01-01',
      to: '2010-12-31',
      interval: '1d',
    });
    expect(!empty.ok && empty.error.code).toBe('NOT_FOUND');
    const { provider, fetchJson } = setup({});
    expect(
      await provider.getHistoricalPrices(listing('SAP.DEX'), {
        from: '2026-12-31',
        to: '2026-01-01',
        interval: '1d',
      }),
    ).toMatchObject({
      ok: false,
      error: { code: 'UNSUPPORTED' },
    });
    expect(fetchJson).not.toHaveBeenCalled();
  });
});

describe('Alpha Vantage – üzenetek HTTP 200-zal', () => {
  it('„Information” (túl sűrű hívás / napi keret) → RATE_LIMITED', async () => {
    const result = await setup({
      GLOBAL_QUOTE: ok(fixture('information-rate-limit')),
    }).provider.getLatestQuote(listing('SAP.DEX'));
    expect(!result.ok && result.error.code).toBe('RATE_LIMITED');
    expect(!result.ok && result.error.message).toMatch(
      /^information: Thank you for using Alpha Vantage!/,
    );
  });

  it('„Error Message” (ismeretlen szimbólum, pl. OTP.BUD) → NOT_FOUND', async () => {
    const result = await setup({
      TIME_SERIES_DAILY: ok(fixture('error-invalid-call')),
    }).provider.getHistoricalPrices(listing('OTP.BUD', 'HUF', 'XBUD'), {
      from: '2026-01-01',
      to: '2026-12-31',
      interval: '1d',
    });
    expect(!result.ok && result.error.code).toBe('NOT_FOUND');
  });

  it('csak prémium végpontra utaló üzenet → UNSUPPORTED; „Note” → RATE_LIMITED (szintetikus szövegek)', async () => {
    const premium = await setup({
      GLOBAL_QUOTE: ok({
        Information: 'Thank you for using Alpha Vantage! This is a premium endpoint.',
      }),
    }).provider.getLatestQuote(listing('SAP.DEX'));
    expect(!premium.ok && premium.error.code).toBe('UNSUPPORTED');
    const note = await setup({
      GLOBAL_QUOTE: ok({ Note: 'Our standard API call frequency is 5 calls per minute.' }),
    }).provider.getLatestQuote(listing('SAP.DEX'));
    expect(!note.ok && note.error.code).toBe('RATE_LIMITED');
  });

  it('HTTP-hibák leképezése; a kulcs soha nincs a hibaüzenetben', async () => {
    const result = await setup({
      GLOBAL_QUOTE: { ok: false, error: 'TIMEOUT' },
    }).provider.getLatestQuote(listing('SAP.DEX'));
    expect(!result.ok && result.error.code).toBe('TIMEOUT');
    expect(JSON.stringify(result)).not.toContain(API_KEY);
  });
});

describe('Alpha Vantage – kulcs és kérésfékező', () => {
  it('a kulcs az `apikey` paraméterben megy; kulcs nélkül UNSUPPORTED, HTTP nélkül', async () => {
    const withKey = setup({ GLOBAL_QUOTE: ok(fixture('quote-sap-dex')) });
    await withKey.provider.getLatestQuote(listing('SAP.DEX'));
    expect(withKey.urls()[0]?.searchParams.get('apikey')).toBe(API_KEY);

    const withoutKey = setup({}, '  ');
    expect(await withoutKey.provider.getLatestQuote(listing('SAP.DEX'))).toMatchObject({
      ok: false,
      error: { code: 'UNSUPPORTED' },
    });
    expect(withoutKey.fetchJson).not.toHaveBeenCalled();
  });

  it('két kérés között legalább 2 s telik el (≤ 1 kérés/s, biztonsági ráhagyással)', async () => {
    const { provider, sleep } = setup({ GLOBAL_QUOTE: ok(fixture('quote-sap-dex')) });
    await provider.getLatestQuote(listing('SAP.DEX'));
    await provider.getLatestQuote(listing('SAP.DEX'));
    await provider.getLatestQuote(listing('SAP.DEX'));
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([2000, 2000]);
  });
});

describe('Alpha Vantage – osztalék és ETF', () => {
  it('DIVIDENDS AAPL: 59 sorból 58 esemény (a 0,0 összegű AV-adathiba kimarad); a "None" fizetési nap → null', async () => {
    const result = await setup({ DIVIDENDS: ok(fixture('dividends-aapl')) }).provider.getDividends(
      listing('AAPL', 'USD', 'XNAS'),
    );
    expect(result.ok && result.data).toHaveLength(58);
    expect(result.ok && result.data.some((event) => event.exDate === '2022-12-23')).toBe(false);
    expect(result.ok && result.data[0]).toMatchObject({
      exDate: '2026-11-12',
      payDate: '2026-11-16',
      currency: 'USD',
      dividendType: 'regular',
    });
    expect(result.ok && value(result.data[0]?.amount)).toBe('0.27');
    expect(result.ok && result.data.find((event) => event.exDate === '2016-05-05')).toMatchObject({
      payDate: null,
    });
  });

  it('SPLITS IBM (demo): időrendben, a szorzó pontosan; az árigazítás (1.046) is átjön – a szűrés a domainé', async () => {
    const result = await setup({ SPLITS: ok(fixture('splits-ibm-demo')) }).provider.getSplits(
      listing('IBM', 'USD', 'XNYS'),
    );
    expect(
      result.ok && result.data.map((event) => [event.effectiveDate, value(event.ratioTo)]),
    ).toEqual([
      ['1999-05-27', '2'],
      ['2021-11-04', '1.046'],
    ]);
    expect(result.ok && value(result.data[0]?.ratioFrom)).toBe('1');
    expect(result.ok && result.provenance.asOf).toBe('2021-11-04');
  });

  it('SPLITS: felosztás nélkül üres lista (érvényes, nem NOT_FOUND); hibás sor kimarad; rossz séma → INVALID_RESPONSE', async () => {
    const none = await setup({ SPLITS: ok({ symbol: 'X', data: [] }) }).provider.getSplits(
      listing('X', 'USD'),
    );
    expect(none.ok && none.data).toEqual([]);
    const partial = await setup({
      SPLITS: ok({
        data: [
          { effective_date: 'nem dátum', split_factor: '2' },
          { effective_date: '2020-08-31', split_factor: '0' },
        ],
      }),
    }).provider.getSplits(listing('X', 'USD'));
    expect(partial.ok && partial.data).toEqual([]);
    const broken = await setup({ SPLITS: ok({ foo: 1 }) }).provider.getSplits(listing('X', 'USD'));
    expect(!broken.ok && broken.error.code).toBe('INVALID_RESPONSE');
  });

  it('ETF_PROFILE SPY: TER törtként; a név nincs a forrásban (null)', async () => {
    const result = await setup({
      ETF_PROFILE: ok(fixture('etf-profile-spy')),
    }).provider.getEtfProfile(listing('SPY', 'USD', 'ARCX'));
    expect(result.ok && value(result.data.ter)).toBe('0.000945');
    expect(result.ok && result.data.name).toBeNull();
    expect(result.ok && result.provenance.asOf).toBe('2026-12-18');
  });

  it('ETF_PROFILE holdings: pillanatkép a frissítés napjával, súly törtként', async () => {
    const result = await setup({
      ETF_PROFILE: ok(fixture('etf-profile-spy')),
    }).provider.getHoldings(listing('SPY', 'USD', 'ARCX'));
    expect(result.ok && result.data.asOfDate).toBe('2026-12-18');
    expect(result.ok && result.data.holdings).toHaveLength(25);
    expect(result.ok && result.data.holdings[0]).toMatchObject({
      name: 'APPLE INC',
      ticker: 'AAPL',
    });
    expect(result.ok && value(result.data.holdings[0]?.weight)).toBe('0.0825');
  });

  it('üres osztaléklista és holdings nélküli profil → NOT_FOUND', async () => {
    const dividends = await setup({ DIVIDENDS: ok({ data: [] }) }).provider.getDividends(
      listing('X', 'USD'),
    );
    expect(!dividends.ok && dividends.error.code).toBe('NOT_FOUND');
    const holdings = await setup({
      ETF_PROFILE: ok({
        net_expense_ratio: '0.001',
        last_updated: '2026-12-18 00:01 UTC',
        holdings: [],
      }),
    }).provider.getHoldings(listing('X', 'USD'));
    expect(!holdings.ok && holdings.error.code).toBe('NOT_FOUND');
  });
});

describe('Alpha Vantage – kimutatások (3 kérés)', () => {
  const IBM_ROUTES: Routes = {
    INCOME_STATEMENT: ok(fixture('income-statement-ibm-demo')),
    BALANCE_SHEET: ok(fixture('balance-sheet-ibm-demo')),
    CASH_FLOW: ok(fixture('cash-flow-ibm-demo')),
  };

  it('IBM FY2025: a három kimutatás egy időszakban; a netIncome a tulajdonosokra jutó sorba kerül', async () => {
    const { provider, urls } = setup(IBM_ROUTES);

    const result = await provider.getStatements(symbolRef('IBM'), {
      periodTypes: ['FY'],
      limit: 2,
    });

    expect(urls().map((url) => url.searchParams.get('function'))).toEqual([
      'INCOME_STATEMENT',
      'BALANCE_SHEET',
      'CASH_FLOW',
    ]);
    const fy = result.ok ? result.data.periods[0] : undefined;
    expect(result.ok && result.data.periods.map((p) => p.period.fiscalYear)).toEqual([2025, 2024]);
    expect(fy).toMatchObject({
      currency: 'USD',
      accountingStandard: 'UNKNOWN',
      sourceRef: 'alpha_vantage:IBM',
      isRestated: false,
    });
    expect(fy?.period).toMatchObject({
      type: 'FY',
      fiscalPeriod: 'FY',
      startDate: null,
      endDate: '2025-12-31',
    });
    expect(value(fy?.incomeStatement.revenue)).toBe('67536000000');
    expect(value(fy?.incomeStatement.net_income_attributable_parent)).toBe('10593000000');
    expect(fy?.incomeStatement.net_income).toBeNull();
    expect(value(fy?.balanceSheet.total_assets)).toBe('151880000000');
    expect(value(fy?.balanceSheet.equity_attributable_parent)).toBe('32648000000');
    expect(fy?.balanceSheet.long_term_debt).toBeNull();
    expect(value(fy?.cashFlow.capital_expenditure)).toBe('1091000000');
    expect(value(fy?.cashFlow.dividends_paid)).toBe('6255000000');
    expect(fy?.lineSources.revenue).toBe('alpha_vantage:INCOME_STATEMENT.totalRevenue');
  });

  it('IBM negyedévek: naptári év → a 2026-09-30-i negyedév a 2026-os év Q3-a', async () => {
    const result = await setup(IBM_ROUTES).provider.getStatements(symbolRef('IBM'), {
      periodTypes: ['Q'],
      limit: 4,
    });
    expect(
      result.ok &&
        result.data.periods.map((p) => `${p.period.fiscalYear} ${p.period.fiscalPeriod}`),
    ).toEqual(['2026 Q3', '2026 Q2', '2026 Q1', '2025 Q4']);
  });

  it('SAP: EUR, az árbevétel egyezik a SEC-ből kiolvasott értékkel; a mérleg és a cash flow kvóta miatt hiányzik', async () => {
    const { provider, urls } = setup({
      INCOME_STATEMENT: ok(fixture('income-statement-sap')),
      BALANCE_SHEET: ok(fixture('information-rate-limit')),
    });
    const result = await provider.getStatements(symbolRef('SAP'), {
      periodTypes: ['FY'],
      limit: 1,
    });
    const fy = result.ok ? result.data.periods[0] : undefined;
    expect(urls()).toHaveLength(2);
    expect(fy?.currency).toBe('EUR');
    expect(value(fy?.incomeStatement.revenue)).toBe('36800000000');
    expect(fy?.balanceSheet.total_assets).toBeNull();
  });

  it('az eredménykimutatás hibája a lekérés hibája; a többi kimutatás hibája nem', async () => {
    const incomeFails = await setup({
      INCOME_STATEMENT: ok(fixture('information-rate-limit')),
    }).provider.getStatements(symbolRef('IBM'), {
      periodTypes: ['FY'],
      limit: 1,
    });
    expect(!incomeFails.ok && incomeFails.error.code).toBe('RATE_LIMITED');
    const cashFails = await setup({
      ...IBM_ROUTES,
      CASH_FLOW: { ok: false, error: 'TIMEOUT' },
    }).provider.getStatements(symbolRef('IBM'), {
      periodTypes: ['FY'],
      limit: 1,
    });
    expect(cashFails.ok && cashFails.data.periods[0]?.cashFlow.operating_cash_flow).toBeNull();
    const badSchema = await setup({
      INCOME_STATEMENT: ok({ annualReports: 'x' }),
    }).provider.getStatements(symbolRef('IBM'), {
      periodTypes: ['FY'],
      limit: 1,
    });
    expect(!badSchema.ok && badSchema.error.code).toBe('INVALID_RESPONSE');
  });

  it.each([
    [
      'nem szimbólum-hivatkozás',
      { ...symbolRef('IBM'), identifierType: 'CIK' as const },
      ['FY'] as const,
      1,
    ],
    ['csak TTM', symbolRef('IBM'), ['TTM'] as const, 1],
    ['túl nagy limit', symbolRef('IBM'), ['FY'] as const, 41],
  ])('%s → UNSUPPORTED, nincs HTTP-hívás', async (_case, ref, periodTypes, limit) => {
    const { provider, fetchJson } = setup(IBM_ROUTES);
    expect(await provider.getStatements(ref, { periodTypes, limit })).toMatchObject({
      ok: false,
      error: { code: 'UNSUPPORTED' },
    });
    expect(fetchJson).not.toHaveBeenCalled();
  });
});
