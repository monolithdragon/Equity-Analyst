import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { Clock } from '@/application/ports/clock';
import type { ProviderInstrumentRef, ProviderListingRef } from '@/application/ports/provider-refs';
import { currencyCode } from '@/domain/shared/currency';
import type { fetchJson as FetchJson, FetchJsonResult } from '@/infrastructure/http/fetch-json';
import { LINE_MAPPINGS } from '@/infrastructure/providers/shared/xbrl-line-mapping';
import { createFmpProvider } from './adapter';
import { FMP_STATEMENT_FIELDS } from './normalize';

/**
 * Fixture-ök: az FMP valódi válaszai a T-06-01 saját ingyenes kulcsos lekéréseiből (2026-12-19); a napi idősor
 * az utolsó 30 napra rövidítve, az értékek változatlanok. Az elvárt keresési eredményt független Python-számítás
 * adta a migráció `fmp` tőzsdekód-tábláival.
 */
const ROOT = process.cwd();
const FIXTURES = join(ROOT, 'src/infrastructure/providers/fmp/__fixtures__');
const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8'));
const EXCHANGE_CODES: ReadonlyMap<string, string> = new Map(
  [
    ...readFileSync(
      join(ROOT, 'supabase/migrations/20261219175555_market_data.sql'),
      'utf8',
    ).matchAll(/\('fmp', '([A-Z]+)', '([A-Z]{4})'\)/g),
  ].map((match) => [match[1], match[2]]),
);

const API_KEY = 'TEST-FMP-KEY';
const clock: Clock = { now: () => new Date('2026-12-19T23:00:00.000Z') };
const ok = (json: unknown): FetchJsonResult => ({ ok: true, status: 200, json });
const PAYMENT_REQUIRED: FetchJsonResult = { ok: false, error: 'UPSTREAM_ERROR', status: 402 };

function setup(routes: Readonly<Record<string, FetchJsonResult>>, apiKey = API_KEY) {
  const fetchJson = vi.fn<typeof FetchJson>(async (url) => {
    const parsed = new URL(String(url));
    const path = parsed.pathname.replace('/stable/', '');
    const period = parsed.searchParams.get('period');
    return (
      routes[period ? `${path}:${period}` : path] ?? { ok: false, error: 'NOT_FOUND', status: 404 }
    );
  });
  const provider = createFmpProvider({ apiKey, clock, exchangeCodes: EXCHANGE_CODES, fetchJson });
  const urls = () => fetchJson.mock.calls.map(([url]) => new URL(String(url)));
  return { provider, fetchJson, urls };
}

const listing = (
  providerSymbol: string,
  currency = 'USD',
  exchangeMic = 'XNAS',
): ProviderListingRef => ({
  listingId: 'l-1',
  providerId: 'fmp',
  providerSymbol,
  exchangeMic,
  tradingCurrency: currencyCode(currency),
});

const symbolRef = (identifier: string): ProviderInstrumentRef => ({
  instrumentId: 'i-1',
  providerId: 'fmp',
  identifierType: 'SYMBOL',
  identifier,
});

const value = (dec: { toFixed(): string } | null | undefined) => dec?.toFixed() ?? null;

describe('FMP – keresés (search-symbol + search-name)', () => {
  it('„SAP”: 2 kérés, átfedés nélkül 33 jelölt; a le nem képezhető helyszín (OTC, JNB, BSE …) kimarad', async () => {
    const { provider, urls } = setup({
      'search-symbol': ok(fixture('search-symbol-sap')),
      'search-name': ok(fixture('search-name-sap')),
    });

    const result = await provider.search('SAP');

    expect(urls().map((url) => url.pathname)).toEqual([
      '/stable/search-symbol',
      '/stable/search-name',
    ]);
    expect(result.ok && result.data).toHaveLength(33);
    const bySymbol = new Map(result.ok ? result.data.map((c) => [c.providerSymbol, c]) : []);
    expect(bySymbol.get('SAP.DE')).toMatchObject({
      symbol: 'SAP',
      exchangeMic: 'XETR',
      tradingCurrency: 'EUR',
      instrumentType: null,
    });
    expect(bySymbol.get('SAP')).toMatchObject({
      symbol: 'SAP',
      exchangeMic: 'XNYS',
      tradingCurrency: 'USD',
    });
    // A londoni penny (GBp) → GBX, nem GBP (100-szoros hiba lenne).
    expect(bySymbol.get('SAPL.L')).toMatchObject({
      symbol: 'SAPL',
      exchangeMic: 'XLON',
      tradingCurrency: 'GBX',
    });
    expect(bySymbol.has('SAP.JO')).toBe(false);
    expect(bySymbol.has('SAPX')).toBe(false);
  });

  it('ha az egyik keresés hibázik, a másik eredménye megmarad; ha mindkettő, a hiba jön vissza', async () => {
    const partial = await setup({
      'search-symbol': PAYMENT_REQUIRED,
      'search-name': ok(fixture('search-name-sap')),
    }).provider.search('SAP');
    expect(partial.ok).toBe(true);
    const failed = await setup({
      'search-symbol': PAYMENT_REQUIRED,
      'search-name': { ok: false, error: 'TIMEOUT' },
    }).provider.search('SAP');
    expect(!failed.ok && failed.error.code).toBe('TIMEOUT');
  });
});

describe('FMP – árfolyam, idősor, osztalék (USA)', () => {
  it('quote AAPL: ár, előző záró, időbélyeg; a pénznem a jegyzésé', async () => {
    const { provider, urls } = setup({ quote: ok(fixture('quote-aapl')) });

    const result = await provider.getLatestQuote(listing('AAPL'));

    expect(urls()[0]?.searchParams.get('symbol')).toBe('AAPL');
    expect(urls()[0]?.searchParams.get('apikey')).toBe(API_KEY);
    expect(
      result.ok && [
        value(result.data.price),
        value(result.data.previousClose),
        result.data.currency,
      ],
    ).toEqual(['337.76', '328.73', 'USD']);
    expect(result.ok && result.data.quoteTime).toBe('2026-12-18T21:00:00.000Z');
    expect(result.ok && result.provenance).toMatchObject({
      providerId: 'fmp',
      quality: 'B',
      delay: 'delayed',
    });
  });

  it('nem USA-szimbólum az ingyenes keretben (HTTP 402) → UNSUPPORTED; más szimbólum a válaszban → INVALID_RESPONSE', async () => {
    const restricted = await setup({ quote: PAYMENT_REQUIRED }).provider.getLatestQuote(
      listing('SAP.DE', 'EUR', 'XETR'),
    );
    expect(!restricted.ok && restricted.error).toMatchObject({
      code: 'UNSUPPORTED',
      httpStatus: 402,
    });
    const other = await setup({ quote: ok(fixture('quote-spy')) }).provider.getLatestQuote(
      listing('AAPL'),
    );
    expect(!other.ok && other.error.code).toBe('INVALID_RESPONSE');
    const empty = await setup({ quote: ok([]) }).provider.getLatestQuote(listing('AAPL'));
    expect(!empty.ok && empty.error.code).toBe('NOT_FOUND');
  });

  it('napi idősor: a tartomány paraméterként is megy; időrendben; csak napi', async () => {
    const { provider, urls } = setup({ 'historical-price-eod/full': ok(fixture('eod-aapl')) });

    const result = await provider.getHistoricalPrices(listing('AAPL'), {
      from: '2026-12-14',
      to: '2026-12-18',
      interval: '1d',
    });

    expect(urls()[0]?.searchParams.get('from')).toBe('2026-12-14');
    expect(urls()[0]?.searchParams.get('to')).toBe('2026-12-18');
    expect(result.ok && result.data.map((bar) => bar.date)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
    ]);
    expect(result.ok && value(result.data.at(-1)?.close)).toBe('337.76');
    expect(result.ok && result.data.at(-1)?.adjustedClose).toBeNull();

    const weekly = await provider.getHistoricalPrices(listing('AAPL'), {
      from: '2026-01-01',
      to: '2026-12-18',
      interval: '1wk',
    });
    expect(!weekly.ok && weekly.error.code).toBe('UNSUPPORTED');
  });

  it('osztalék AAPL: a nem igazított összeg, a legújabb elöl', async () => {
    const result = await setup({ dividends: ok(fixture('dividends-aapl')) }).provider.getDividends(
      listing('AAPL'),
    );
    expect(result.ok && result.data).toHaveLength(5);
    expect(result.ok && result.data[0]).toMatchObject({
      exDate: '2026-11-12',
      payDate: '2026-11-16',
      currency: 'USD',
    });
    expect(result.ok && value(result.data[0]?.amount)).toBe('0.27');
  });
});

describe('FMP – eredménykimutatás', () => {
  it('AAPL FY2026: egyezik a SEC-ből kiolvasott értékekkel; a 0-val kitöltött mezők „nincs adat”', async () => {
    const { provider, urls } = setup({
      'income-statement:annual': ok(fixture('income-statement-aapl')),
    });

    const result = await provider.getStatements(symbolRef('AAPL'), {
      periodTypes: ['FY'],
      limit: 5,
    });

    expect(urls()[0]?.searchParams.get('period')).toBe('annual');
    const fy = result.ok ? result.data.periods[0] : undefined;
    expect(result.ok && result.data.periods.map((p) => p.period.fiscalYear)).toEqual([
      2026, 2025, 2024, 2023, 2022,
    ]);
    expect(fy?.period).toMatchObject({
      type: 'FY',
      fiscalPeriod: 'FY',
      startDate: null,
      endDate: '2026-09-26',
    });
    expect(value(fy?.incomeStatement.revenue)).toBe('478834000000');
    expect(value(fy?.incomeStatement.net_income_attributable_parent)).toBe('132175000000');
    expect(value(fy?.incomeStatement.eps_diluted)).toBe('8.98');
    // Az FMP 0-t ad, a SEC-ben nincs ilyen tény → null (nem 0).
    expect(fy?.incomeStatement.interest_expense).toBeNull();
    expect(fy?.incomeStatement.interest_income).toBeNull();
    expect(fy?.balanceSheet.total_assets).toBeNull();
    expect(fy).toMatchObject({
      currency: 'USD',
      accountingStandard: 'UNKNOWN',
      filedAt: '2026-11-03',
      sourceRef: 'fmp:AAPL',
    });
  });

  it('negyedév az ingyenes keretben nem érhető el (402) → az éves még visszajön', async () => {
    const { provider } = setup({
      'income-statement:annual': ok(fixture('income-statement-aapl')),
      'income-statement:quarter': PAYMENT_REQUIRED,
    });
    const result = await provider.getStatements(symbolRef('AAPL'), {
      periodTypes: ['FY', 'Q'],
      limit: 2,
    });
    expect(result.ok && result.data.periods.map((p) => p.period.type)).toEqual(['FY', 'FY']);
    const onlyQuarter = await setup({
      'income-statement:quarter': PAYMENT_REQUIRED,
    }).provider.getStatements(symbolRef('AAPL'), {
      periodTypes: ['Q'],
      limit: 2,
    });
    expect(!onlyQuarter.ok && onlyQuarter.error.code).toBe('UNSUPPORTED');
  });

  it('a mezőmegfeleltetés kulcsai a közös sorlista megfelelő kimutatásának sorai', () => {
    for (const [statement, { fields }] of Object.entries(FMP_STATEMENT_FIELDS)) {
      const known = new Set(
        LINE_MAPPINGS.filter((m) => m.statement === statement).map((m) => m.line),
      );
      for (const line of Object.keys(fields))
        expect(known.has(line), `${statement}.${line}`).toBe(true);
    }
  });

  it('AAPL FY2026 mérleg + cash flow: 3 kérés; az értékek egyeznek a SEC-kel; a negatív kiáramlás pozitív nagyság', async () => {
    const { provider, urls } = setup({
      'income-statement:annual': ok(fixture('income-statement-aapl')),
      'balance-sheet-statement:annual': ok(fixture('balance-sheet-statement-aapl')),
      'cash-flow-statement:annual': ok(fixture('cash-flow-statement-aapl')),
    });

    const result = await provider.getStatements(symbolRef('AAPL'), {
      periodTypes: ['FY'],
      limit: 1,
    });

    expect(urls().map((url) => url.pathname)).toEqual([
      '/stable/income-statement',
      '/stable/balance-sheet-statement',
      '/stable/cash-flow-statement',
    ]);
    const fy = result.ok ? result.data.periods[0] : undefined;
    // SEC (us-gaap, 10-K 0000320193-26-000026) azonos értékei:
    expect(value(fy?.balanceSheet.total_assets)).toBe('404548000000');
    expect(value(fy?.balanceSheet.total_liabilities)).toBe('292455000000');
    expect(value(fy?.balanceSheet.equity_attributable_parent)).toBe('112093000000');
    expect(value(fy?.balanceSheet.receivables)).toBe('43817000000');
    expect(value(fy?.balanceSheet.long_term_debt)).toBe('68208000000');
    expect(value(fy?.cashFlow.operating_cash_flow)).toBe('145097000000');
    expect(value(fy?.cashFlow.capital_expenditure)).toBe('9041000000');
    expect(value(fy?.cashFlow.dividends_paid)).toBe('15721000000');
    expect(value(fy?.cashFlow.share_repurchase)).toBe('86390000000');
    // Az FMP 0-val kitöltött mezői (goodwill, minorityInterest, capitalLeaseObligations) → null:
    expect(fy?.balanceSheet.goodwill).toBeNull();
    expect(fy?.balanceSheet.minority_interest).toBeNull();
    expect(fy?.balanceSheet.lease_liabilities).toBeNull();
    // Megbízhatatlan mezők (incomeTaxesPaid: 0, a SEC szerint 34 588 M) nincsenek leképezve:
    expect(fy?.cashFlow.income_taxes_paid).toBeNull();
    expect(fy?.lineSources.capital_expenditure).toBe('fmp:cash-flow-statement.capitalExpenditure');
  });

  it('a mérleg / cash flow hibája nem állítja meg a lekérést; más pénznemű mérlegsor kimarad', async () => {
    const balance = (fixture('balance-sheet-statement-aapl') as Record<string, unknown>[]).map(
      (row) => ({
        ...row,
        reportedCurrency: 'EUR',
      }),
    );
    const result = await setup({
      'income-statement:annual': ok(fixture('income-statement-aapl')),
      'balance-sheet-statement:annual': ok(balance),
      'cash-flow-statement:annual': { ok: false, error: 'TIMEOUT' },
    }).provider.getStatements(symbolRef('AAPL'), { periodTypes: ['FY'], limit: 1 });
    const fy = result.ok ? result.data.periods[0] : undefined;
    expect(value(fy?.incomeStatement.revenue)).toBe('478834000000');
    expect(fy?.balanceSheet.total_assets).toBeNull();
    expect(fy?.cashFlow.operating_cash_flow).toBeNull();
  });
});

describe('FMP – kulcs és hibák', () => {
  it('kulcs nélkül UNSUPPORTED, HTTP nélkül; hibaüzenet-törzs → UPSTREAM_ERROR; a kulcs nincs a hibában', async () => {
    const noKey = setup({}, '');
    expect(await noKey.provider.getLatestQuote(listing('AAPL'))).toMatchObject({
      ok: false,
      error: { code: 'UNSUPPORTED' },
    });
    expect(noKey.fetchJson).not.toHaveBeenCalled();

    const message = await setup({
      quote: ok({ 'Error Message': 'Invalid API KEY.' }),
    }).provider.getLatestQuote(listing('AAPL'));
    expect(!message.ok && message.error.code).toBe('UPSTREAM_ERROR');
    expect(JSON.stringify(message)).not.toContain(API_KEY);
  });

  it.each([
    ['érvénytelen keresőszó', (p: ReturnType<typeof createFmpProvider>) => p.search('  ')],
    [
      'rossz dátumtartomány',
      (p: ReturnType<typeof createFmpProvider>) =>
        p.getHistoricalPrices(listing('AAPL'), {
          from: '2026-12-31',
          to: '2026-01-01',
          interval: '1d',
        }),
    ],
    [
      'nem szimbólum-hivatkozás',
      (p: ReturnType<typeof createFmpProvider>) =>
        p.getStatements(
          { ...symbolRef('AAPL'), identifierType: 'CIK' },
          { periodTypes: ['FY'], limit: 1 },
        ),
    ],
    [
      'csak TTM',
      (p: ReturnType<typeof createFmpProvider>) =>
        p.getStatements(symbolRef('AAPL'), { periodTypes: ['TTM'], limit: 1 }),
    ],
  ])('%s → UNSUPPORTED, nincs HTTP-hívás', async (_case, call) => {
    const { provider, fetchJson } = setup({});
    expect(await call(provider)).toMatchObject({ ok: false, error: { code: 'UNSUPPORTED' } });
    expect(fetchJson).not.toHaveBeenCalled();
  });

  it.each([
    ['quote', (p: ReturnType<typeof createFmpProvider>) => p.getLatestQuote(listing('AAPL'))],
    [
      'historical-price-eod/full',
      (p: ReturnType<typeof createFmpProvider>) =>
        p.getHistoricalPrices(listing('AAPL'), {
          from: '2026-01-01',
          to: '2026-12-31',
          interval: '1d',
        }),
    ],
    ['dividends', (p: ReturnType<typeof createFmpProvider>) => p.getDividends(listing('AAPL'))],
    [
      'income-statement:annual',
      (p: ReturnType<typeof createFmpProvider>) =>
        p.getStatements(symbolRef('AAPL'), { periodTypes: ['FY'], limit: 1 }),
    ],
  ])('rossz séma (%s) → INVALID_RESPONSE', async (route, call) => {
    const { provider } = setup({ [route]: ok({ unexpected: true }) });
    expect(await call(provider)).toMatchObject({ ok: false, error: { code: 'INVALID_RESPONSE' } });
  });
});
