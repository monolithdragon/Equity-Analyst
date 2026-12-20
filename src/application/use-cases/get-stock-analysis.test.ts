import { describe, expect, it, vi } from 'vitest';
import type { MetricTableView, MetricView } from '@/application/dto/stock-analysis-view-model';
import type { NormalizedStatementPeriod } from '@/application/ports/financial-statements-provider';
import type { StoredStatements } from '@/application/ports/repositories';
import { type CurrencyCode, currencyCode } from '@/domain/shared/currency';
import { type Dec, dec } from '@/domain/shared/decimal';
import type { FiscalPeriod, PeriodType } from '@/domain/shared/period';
import type { GetFxRate } from './get-fx-rate';
import { makeGetStockAnalysis } from './get-stock-analysis';
import { createMemoryRepositories, provenance } from './test-fixtures';

const USD = currencyCode('USD');
const EUR = currencyCode('EUR');
const NOW = new Date('2026-12-20T12:00:00.000Z');

type Lines = Readonly<Record<string, string | null>>;
const decs = (lines: Lines): Record<string, Dec | null> =>
  Object.fromEntries(Object.entries(lines).map(([k, v]) => [k, v === null ? null : dec(v)]));

function period(
  options: {
    type?: PeriodType;
    fiscalPeriod?: FiscalPeriod;
    year: number;
    endDate: string;
    currency?: CurrencyCode;
  },
  lines: { is?: Lines; bs?: Lines; cf?: Lines },
): NormalizedStatementPeriod {
  return {
    period: {
      type: options.type ?? 'FY',
      fiscalPeriod: options.fiscalPeriod ?? 'FY',
      fiscalYear: options.year,
      startDate: null,
      endDate: options.endDate,
    },
    currency: options.currency ?? USD,
    accountingStandard: 'US_GAAP',
    sourceRef: `acc-${options.endDate}`,
    filedAt: null,
    isRestated: false,
    lineSources: { revenue: 'us-gaap:Revenues' },
    incomeStatement: decs(lines.is ?? {}),
    balanceSheet: decs(lines.bs ?? {}),
    cashFlow: decs(lines.cf ?? {}),
  };
}

/** A docs/06_FINANCIAL_FORMULAS.md közös példavállalata (tárgyév) – a származtatott sorok nincsenek közölve. */
const EXAMPLE_CURRENT: { is: Lines; bs: Lines; cf: Lines } = {
  is: {
    revenue: '1000',
    cost_of_revenue: '600',
    operating_expenses: '250',
    other_non_operating_income: '5',
    interest_expense: '15',
    income_tax: '30',
    weighted_shares_basic: '50',
    weighted_shares_diluted: '55',
  },
  bs: {
    cash_and_equivalents: '150',
    short_term_debt: '100',
    long_term_debt: '400',
    total_current_assets: '600',
    total_non_current_assets: '1400',
    total_current_liabilities: '500',
    total_non_current_liabilities: '700',
    shares_outstanding: '50',
  },
  cf: {
    operating_cash_flow: '160',
    capital_expenditure: '40',
    dividends_paid: '30',
    debt_repayment: '50',
  },
};
/** Előző év: Revenue 800, Net Income 100, Operating Income 100 (közölt értékek). */
const EXAMPLE_PREVIOUS = {
  is: {
    revenue: '800',
    operating_income: '100',
    net_income_attributable_parent: '100',
    eps_diluted: '1.6',
  },
};

function stored(
  periods: NormalizedStatementPeriod[],
  quality: 'A' | 'B' = 'A',
): StoredStatements[] {
  return [
    {
      providerId: 'sec_edgar',
      quality,
      fetchedAt: '2026-12-19T08:00:00.000Z',
      statements: {
        periods: [...periods].sort((a, b) => b.period.endDate.localeCompare(a.period.endDate)),
      },
    },
  ];
}

function fakeFxRate(rate: string | null): GetFxRate {
  return {
    execute: vi.fn(async (from, to, date) =>
      rate === null
        ? { ok: false as const, reason: 'NOT_FOUND' as const, messageHu: 'Nincs árfolyam.' }
        : {
            ok: true as const,
            rate: { from, to, date, rate: dec(rate) },
            warnings: [],
            source: 'stored' as const,
          },
    ),
  };
}

async function setup(options: {
  annual?: NormalizedStatementPeriod[];
  quarterly?: NormalizedStatementPeriod[];
  price?: string;
  previousClose?: string | null;
  tradingCurrency?: CurrencyCode;
  fxRate?: string | null;
  instrumentType?: 'stock' | 'etf';
}) {
  const repos = createMemoryRepositories();
  const id = await repos.instruments.create({
    instrumentType: options.instrumentType ?? 'stock',
    name: 'Példa Nyrt.',
    countryCode: 'US',
    providerId: 'fake',
    fetchedAt: '',
    quality: 'B',
  });
  const currency = options.tradingCurrency ?? USD;
  const listingId = await repos.listings.upsert({
    instrumentId: id,
    exchangeMic: 'XNAS',
    symbol: 'PELDA',
    tradingCurrency: currency,
    figi: null,
    isPrimary: true,
  });
  if (options.price !== undefined) {
    await repos.marketData.upsertQuote(
      listingId,
      {
        price: dec(options.price),
        previousClose: options.previousClose ? dec(options.previousClose) : null,
        currency,
        quoteTime: '2026-12-18T21:00:00.000Z',
        delay: 'end_of_day',
      },
      provenance('alpha_vantage', '2026-12-19T08:00:00.000Z'),
    );
  }
  repos.statements.get = vi.fn(async (_id: string, periodType: PeriodType) =>
    periodType === 'FY'
      ? options.annual?.length
        ? stored(options.annual)
        : []
      : options.quarterly?.length
        ? stored(options.quarterly)
        : [],
  );
  const getFxRate = fakeFxRate(options.fxRate === undefined ? '1' : options.fxRate);
  const useCase = makeGetStockAnalysis({ ...repos, getFxRate, clock: { now: () => NOW } });
  return { id, useCase, getFxRate, repos };
}

const EXAMPLE_ANNUAL = [
  period({ year: 2025, endDate: '2025-12-31' }, EXAMPLE_CURRENT),
  period({ year: 2024, endDate: '2024-12-31' }, EXAMPLE_PREVIOUS),
];

function cell(table: MetricTableView, rowId: string, column = -1): MetricView {
  const row = table.rows.find((item) => item.id === rowId);
  if (!row) throw new Error(`Nincs ilyen sor: ${rowId}`);
  return row.cells.at(column) as MetricView;
}
const metric = (metrics: readonly MetricView[], id: string) =>
  metrics.find((item) => item.id === id) as MetricView;
const num = (view: MetricView) => (view.value === null ? null : Number(view.value));

describe('GetStockAnalysis – közös példavállalat (docs/06)', () => {
  it('Pénzügyi kimutatások: S-02 … S-08 a dokumentált értékekkel, időrendben', async () => {
    const { id, useCase } = await setup({ annual: EXAMPLE_ANNUAL, price: '44' });
    const table = (await useCase.financials(id, 'FY')) as MetricTableView;
    expect(table.columns.map((column) => column.labelHu)).toEqual(['FY 2024', 'FY 2025']);
    expect(cell(table, 'gross_profit').value).toBe('400');
    expect(cell(table, 'gross_profit').status).toBe('derived');
    expect(cell(table, 'gross_profit').formula?.id).toBe('S-02');
    expect(cell(table, 'gross_margin').value).toBe('0.4');
    expect(cell(table, 'operating_income').value).toBe('150');
    expect(cell(table, 'operating_margin').value).toBe('0.15');
    expect(cell(table, 'net_income').value).toBe('110');
    expect(cell(table, 'net_margin').value).toBe('0.11');
    expect(cell(table, 'eps_basic').value).toBe('2.2');
    expect(cell(table, 'eps_diluted').value).toBe('2');
    // A közölt sor forrásjelölése a sor forráscímkéjével.
    expect(cell(table, 'revenue').status).toBe('actual');
    expect(cell(table, 'revenue').provenance?.lineSource).toBe('us-gaap:Revenues');
    expect(cell(table, 'revenue').provenance?.sourceRef).toBe('acc-2025-12-31');
    // Közölt érték → actual, a képlet metaadatával (visszakövethetőség).
    expect(cell(table, 'operating_income', 0).status).toBe('actual');
    expect(cell(table, 'operating_income', 0).formula?.id).toBe('S-04');
  });

  it('Növekedés: S-10 0.25, S-11 0.1, S-09 a hígított EPS-ből, DOL (S-46) 2; az első év oszlopa kimarad', async () => {
    const { id, useCase } = await setup({ annual: EXAMPLE_ANNUAL });
    const growth = await useCase.growth(id, 'FY');
    const table = growth?.table as MetricTableView;
    expect(table.columns.map((column) => column.labelHu)).toEqual(['FY 2025']);
    expect(cell(table, 'revenue_growth').value).toBe('0.25');
    expect(cell(table, 'net_income_growth').value).toBe('0.1');
    expect(cell(table, 'eps_growth').value).toBe('0.25'); // (2 − 1.6) / 1.6
    expect(cell(table, 'operating_leverage').value).toBe('2'); // (150/100 − 1) / 0.25
    expect(growth?.operatingLeverageSummary).toBeNull(); // < 3 érvényes évpár
  });

  it('Mérleg és cash flow: S-16 … S-28', async () => {
    const { id, useCase } = await setup({ annual: EXAMPLE_ANNUAL, price: '44' });
    const balance = (await useCase.balanceSheet(id, 'FY')) as MetricTableView;
    expect(cell(balance, 'total_assets').value).toBe('2000');
    expect(cell(balance, 'total_liabilities').value).toBe('1200');
    expect(cell(balance, 'total_equity').value).toBe('800');
    expect(cell(balance, 'total_debt').value).toBe('500');
    expect(cell(balance, 'net_debt').value).toBe('350');
    expect(cell(balance, 'net_cash').value).toBe('-350');
    expect(cell(balance, 'debt_to_equity').value).toBe('0.625');

    const cashFlow = await useCase.cashFlow(id, 'FY');
    const table = cashFlow?.table as MetricTableView;
    expect(cell(table, 'capex').value).toBe('40');
    expect(cell(table, 'free_cash_flow').value).toBe('120');
    expect(cell(table, 'fcf_margin').value).toBe('0.12');
    expect(num(cell(table, 'fcf_conversion'))).toBeCloseTo(120 / 110, 12);
    expect(cell(table, 'fcf_after_dividend').value).toBe('90');
    expect(cell(table, 'fcf_after_dividend_and_debt').value).toBe('40');
    expect(cell(table, 'fcf_after_dividend_and_debt').warnings.map((w) => w.code)).toEqual([
      'GROSS_DEBT_REPAYMENT',
    ]);
    expect(num(cashFlow?.fcfYield as MetricView)).toBeCloseTo(120 / 2200, 12);
  });

  it('Profitabilitás: ROE záró értékkel (ENDING_VALUE_USED), negyedéves nézetben nincs ROIC/ROE/ROA', async () => {
    const { id, useCase } = await setup({ annual: EXAMPLE_ANNUAL });
    const table = (await useCase.profitability(id, 'FY')) as MetricTableView;
    expect(cell(table, 'roe').value).toBe('0.1375');
    expect(cell(table, 'roe').warnings.map((w) => w.code)).toContain('ENDING_VALUE_USED');
    expect(cell(table, 'roa').value).toBe('0.055');
    const quarterly = (await useCase.profitability(id, 'Q')) as MetricTableView;
    expect(quarterly.rows).toEqual([]);
    expect(quarterly.emptyReasonHu).toMatch(/negyedéves/);
  });

  it('Értékeltség: S-15 2200, S-30 2550 (ASSUMED_ZERO), P/E a hígított EPS-sel, P/S, P/B, P/FCF, PEG', async () => {
    const { id, useCase } = await setup({ annual: EXAMPLE_ANNUAL, price: '44' });
    const valuation = await useCase.valuation(id);
    const metrics = valuation?.metrics ?? [];
    expect(valuation?.earningsBasisHu).toBe('FY 2025 (TTM nem számolható)');
    expect(metric(metrics, 'market_cap').value).toBe('2200');
    expect(metric(metrics, 'enterprise_value').value).toBe('2550');
    expect(metric(metrics, 'enterprise_value').warnings.map((w) => w.code)).toEqual([
      'ASSUMED_ZERO',
    ]);
    expect(metric(metrics, 'pe').value).toBe('22'); // 44 / 2 (S-12: hígított EPS)
    expect(metric(metrics, 'pe').inputs.map((input) => [input.name, input.value])).toEqual([
      ['price', '44'],
      ['eps', '2'],
    ]);
    expect(metric(metrics, 'price_to_sales').value).toBe('2.2');
    expect(metric(metrics, 'price_to_book').value).toBe('2.75');
    expect(num(metric(metrics, 'price_to_fcf'))).toBeCloseTo(2200 / 120, 12);
    expect(metric(metrics, 'peg').value).toBe('0.88'); // 22 / (0.25 × 100)
    expect(metric(metrics, 'forward_pe').status).toBe('missing');
    expect(metric(metrics, 'forward_pe').reasonHu).toMatch(/EPS-becslés/);
    // Az osztaléktörténet nincs lekérve → hiányzó adat, nem 0.
    expect(metric(metrics, 'dividend_yield').value).toBeNull();
    expect(metric(metrics, 'dividend_yield').status).toBe('missing');
  });
});

describe('GetStockAnalysis – határesetek', () => {
  it('negatív EPS → P/E „N/É” az okkal (FR-STK-07 AC)', async () => {
    const annual = [
      period(
        { year: 2025, endDate: '2025-12-31' },
        { is: { net_income_attributable_parent: '-25', eps_diluted: '-0.5' } },
      ),
    ];
    const { id, useCase } = await setup({ annual, price: '44' });
    const pe = metric((await useCase.valuation(id))?.metrics ?? [], 'pe');
    expect(pe.status).toBe('not_meaningful');
    expect(pe.value).toBeNull();
    expect(pe.reasonHu).toBe('Nem értelmezhető – negatív EPS.');
  });

  it('hiányzó sor → missing és null, soha nem 0 (pl. hiányzó rövid lejáratú adósság)', async () => {
    const annual = [
      period(
        { year: 2025, endDate: '2025-12-31' },
        { bs: { long_term_debt: '400', cash_and_equivalents: '150' } },
      ),
    ];
    const { id, useCase } = await setup({ annual, price: '44' });
    const balance = (await useCase.balanceSheet(id, 'FY')) as MetricTableView;
    expect(cell(balance, 'short_term_debt')).toMatchObject({ value: null, status: 'missing' });
    expect(cell(balance, 'total_debt')).toMatchObject({
      value: null,
      status: 'missing',
      reason: 'MISSING_INPUT',
    });
    const valuation = await useCase.valuation(id);
    expect(metric(valuation?.metrics ?? [], 'market_cap')).toMatchObject({
      value: null,
      status: 'missing',
    });
  });

  it('eltérő kimutatás- és kereskedési deviza → átváltás fxNote-tal (FR-STK-11)', async () => {
    const annual = EXAMPLE_ANNUAL.map((item) => ({ ...item, currency: EUR }));
    const { id, useCase, getFxRate } = await setup({ annual, price: '44', fxRate: '1.1' });
    const pe = metric((await useCase.valuation(id))?.metrics ?? [], 'pe');
    expect(pe.value).toBe('20'); // 44 USD / (2 EUR × 1.1)
    expect(pe.fxNotes).toEqual([
      {
        inputName: 'eps',
        originalValue: '2',
        originalCurrency: 'EUR',
        convertedCurrency: 'USD',
        rate: '1.1',
        rateDate: '2025-12-31',
        source: 'ECB (Frankfurter)',
      },
    ]);
    expect(getFxRate.execute).toHaveBeenCalledWith('EUR', 'USD', '2025-12-31');
  });

  it('nincs árfolyam → „Nem számolható” (CURRENCY_MISMATCH), nem csendes keverés', async () => {
    const annual = EXAMPLE_ANNUAL.map((item) => ({ ...item, currency: EUR }));
    const { id, useCase } = await setup({ annual, price: '44', fxRate: null });
    const pe = metric((await useCase.valuation(id))?.metrics ?? [], 'pe');
    expect(pe).toMatchObject({ value: null, status: 'missing', reason: 'CURRENCY_MISMATCH' });
  });

  it('TTM: 4 egymást követő negyedév → X-14 oszlop; hiányzó Q4 → magyarázat', async () => {
    const quarter = (year: number, q: FiscalPeriod, endDate: string, revenue: string) =>
      period(
        { type: 'Q', fiscalPeriod: q, year, endDate },
        { is: { revenue, eps_diluted: '0.5' } },
      );
    const four = [
      quarter(2025, 'Q4', '2025-12-31', '240'),
      quarter(2026, 'Q1', '2026-03-31', '250'),
      quarter(2026, 'Q2', '2026-06-30', '255'),
      quarter(2026, 'Q3', '2026-09-30', '260'),
    ];
    const { id, useCase } = await setup({ annual: EXAMPLE_ANNUAL, quarterly: four, price: '44' });
    const ttm = (await useCase.financials(id, 'TTM')) as MetricTableView;
    expect(ttm.columns.map((column) => column.labelHu)).toEqual(['TTM']);
    expect(cell(ttm, 'revenue')).toMatchObject({ value: '1005', status: 'derived' });
    expect(cell(ttm, 'revenue').formula?.id).toBe('X-14');
    expect(cell(ttm, 'eps_diluted').value).toBe('2');
    const valuation = await useCase.valuation(id);
    expect(valuation?.earningsBasisHu).toBe('TTM');
    expect(metric(valuation?.metrics ?? [], 'pe').value).toBe('22');

    const withoutQ4 = four.slice(1);
    const second = await setup({ annual: EXAMPLE_ANNUAL, quarterly: withoutQ4 });
    const missing = (await second.useCase.financials(second.id, 'TTM')) as MetricTableView;
    expect(missing.columns).toEqual([]);
    expect(missing.emptyReasonHu).toMatch(/4 egymást követő negyedév/);
  });

  it('nincs negyedéves adat → üres táblázat magyarázattal; nincs éves adat → magyarázat', async () => {
    const { id, useCase } = await setup({ annual: EXAMPLE_ANNUAL });
    expect((await useCase.financials(id, 'Q'))?.emptyReasonHu).toMatch(/negyedéves/);
    const empty = await setup({});
    expect((await empty.useCase.financials(empty.id, 'FY'))?.emptyReasonHu).toMatch(/éves/);
  });

  it('fejléc: ár, napi változás (X-11), lefedettségi szint; ismeretlen és ETF-azonosító', async () => {
    const quarterly = [
      period({ type: 'Q', fiscalPeriod: 'Q3', year: 2026, endDate: '2026-09-30' }, {}),
    ];
    const { id, useCase } = await setup({
      annual: EXAMPLE_ANNUAL,
      quarterly,
      price: '44',
      previousClose: '40',
    });
    const result = await useCase.header(id);
    if (result.status !== 'ok') throw new Error('várt: ok');
    expect(result.header.price).toMatchObject({ value: '44', currency: 'USD', status: 'actual' });
    expect(result.header.dailyChange.value).toBe('0.1');
    expect(result.header.dailyChange.formula?.id).toBe('X-11');
    expect(result.header.coverageTier).toBe(1);
    expect(result.header.isStale).toBe(false);
    expect(result.header.listing?.symbol).toBe('PELDA');

    expect(await useCase.header('nope')).toEqual({ status: 'not_found' });
    const etf = await setup({ instrumentType: 'etf' });
    expect(await etf.useCase.header(etf.id)).toEqual({
      status: 'wrong_type',
      instrumentType: 'etf',
    });
    expect(await etf.useCase.valuation(etf.id)).toBeNull();
  });

  it('áttekintés: a hiányzó forrású mezők (béta, float) okkal, az 52 hetes sáv idősor nélkül hiányzik', async () => {
    const { id, useCase } = await setup({ annual: EXAMPLE_ANNUAL, price: '44' });
    const overview = await useCase.overview(id);
    const facts = overview?.facts ?? [];
    expect(metric(facts, 'beta')).toMatchObject({ value: null, status: 'missing' });
    expect(metric(facts, 'float_shares').reasonHu).toMatch(/közkézhányad/);
    expect(metric(facts, 'high_52w').status).toBe('missing');
    expect(metric(facts, 'market_cap').value).toBe('2200');
    expect(overview?.profile.countryCode).toBe('US');
    expect(overview?.hasStatements).toBe(true);
    const empty = await setup({ price: '44' });
    expect((await empty.useCase.overview(empty.id))?.hasStatements).toBe(false);
  });
});

describe('GetStockAnalysis – magyar hiányüzenet', () => {
  it('a hiányzó bemenet magyar címkével jelenik meg (nem a kódbeli kulccsal)', async () => {
    const annual = [
      period({ year: 2025, endDate: '2025-12-31' }, { bs: { cash_and_equivalents: '1' } }),
    ];
    const { id, useCase } = await setup({ annual, price: '44' });
    const cap = metric((await useCase.valuation(id))?.metrics ?? [], 'market_cap');
    expect(cap.reasonHu).toBe(
      'Hiányzó bemenet: Forgalomban lévő részvények. A hiányzó adat nem helyettesíthető 0-val.',
    );
  });
});

describe('GetStockAnalysis – részvényfelosztás (X-16, T-07-14)', () => {
  /** Az AAPL valós SEC-adatai: a FY 2017 a 2020-as 4:1 felosztás előtti bejelentésből (nem igazított). */
  const aaplYear = (year: number, endDate: string, eps: string, shares: string) =>
    period({ year, endDate }, { is: { eps_diluted: eps, weighted_shares_diluted: shares } });
  const AAPL = [
    aaplYear(2017, '2017-09-30', '9.21', '5251692000'),
    aaplYear(2018, '2018-09-29', '2.98', '20000435000'),
    aaplYear(2019, '2019-09-28', '2.97', '18595651000'),
    aaplYear(2020, '2020-09-26', '3.28', '17528214000'),
  ];

  async function withSplit() {
    const context = await setup({ annual: AAPL, price: '337.76' });
    await context.repos.splits.save(
      context.id,
      [{ effectiveDate: '2020-08-28', ratioFrom: dec('1'), ratioTo: dec('4') }],
      provenance('alpha_vantage'),
    );
    return context;
  }

  it('a nem igazított FY 2017 EPS-e és részvényszáma igazítva, X-16 képlettel és figyelmeztetéssel; a többi változatlan', async () => {
    const { id, useCase } = await withSplit();
    const table = (await useCase.financials(id, 'FY')) as MetricTableView;
    const eps2017 = cell(table, 'eps_diluted', 0);
    expect(eps2017).toMatchObject({ value: '2.3025', status: 'derived' });
    expect(eps2017.formula?.id).toBe('X-16');
    expect(eps2017.warnings.map((w) => w.code)).toEqual(['SPLIT_ADJUSTED']);
    expect(eps2017.inputs.map((input) => [input.name, input.value])).toEqual(
      expect.arrayContaining([
        ['reportedValue', '9.21'],
        ['factor', '4'],
      ]),
    );
    expect(eps2017.inputs.map((input) => input.labelHu)).toEqual(
      expect.arrayContaining([
        'Felosztás szorzója (2020. 08. 28.)',
        'Felosztás utáni részvényszám (2020. 09. 26.)',
      ]),
    );
    expect(eps2017.provenance?.lineSource).toBeNull(); // a teszt-időszak csak a `revenue` forrássorát adja
    expect(cell(table, 'eps_diluted', 1)).toMatchObject({ value: '2.98', status: 'actual' });
    expect(cell(table, 'eps_diluted', 3)).toMatchObject({ value: '3.28', status: 'actual' });
  });

  it('a növekedés az igazított EPS-ből számol: FY 2018 ≈ +29%, nem −68%', async () => {
    const { id, useCase } = await withSplit();
    const growth = (await useCase.growth(id, 'FY'))?.table as MetricTableView;
    expect(growth.columns[0]?.labelHu).toBe('FY 2018');
    expect(num(cell(growth, 'eps_growth', 0))).toBeCloseTo((2.98 - 2.3025) / 2.3025, 12);
  });

  it('a forgalomban lévő részvényszám saját idősorral dönt (AAPL FY 2018: a súlyozott már igazított, a forgalomban lévő nem)', async () => {
    const annual = [
      period(
        { year: 2018, endDate: '2018-09-29' },
        {
          is: { eps_diluted: '2.98', weighted_shares_diluted: '20000435000' },
          bs: { shares_outstanding: '4754986000' },
        },
      ),
      period(
        { year: 2020, endDate: '2020-09-26' },
        {
          is: { eps_diluted: '3.28', weighted_shares_diluted: '17528214000' },
          bs: { shares_outstanding: '16976763000' },
        },
      ),
    ];
    const context = await setup({ annual });
    await context.repos.splits.save(
      context.id,
      [{ effectiveDate: '2020-08-28', ratioFrom: dec('1'), ratioTo: dec('4') }],
      provenance('alpha_vantage'),
    );
    const balance = (await context.useCase.balanceSheet(context.id, 'FY')) as MetricTableView;
    expect(cell(balance, 'shares_outstanding', 0)).toMatchObject({
      value: '19019944000',
      status: 'derived',
    });
    expect(cell(balance, 'shares_outstanding', 0).formula?.id).toBe('X-16');
    const table = (await context.useCase.financials(context.id, 'FY')) as MetricTableView;
    expect(cell(table, 'eps_diluted', 0)).toMatchObject({ value: '2.98', status: 'actual' });
  });

  it('felosztás nélkül (vagy árigazításnál, pl. 1,046) nincs igazítás', async () => {
    const { id, useCase, repos } = await setup({ annual: AAPL });
    const plain = (await useCase.financials(id, 'FY')) as MetricTableView;
    expect(cell(plain, 'eps_diluted', 0)).toMatchObject({ value: '9.21', status: 'actual' });
    await repos.splits.save(
      id,
      [{ effectiveDate: '2021-11-04', ratioFrom: dec('1'), ratioTo: dec('1.046') }],
      provenance('alpha_vantage'),
    );
    const spinOff = (await useCase.financials(id, 'FY')) as MetricTableView;
    expect(cell(spinOff, 'eps_diluted', 0)).toMatchObject({ value: '9.21', status: 'actual' });
  });

  it('nem ellenőrizhető igazítás (hiányzó részvényszám) → az EPS „—” az okkal, nem félrevezető érték', async () => {
    const annual = [
      period({ year: 2017, endDate: '2017-09-30' }, { is: { eps_diluted: '9.21' } }),
      AAPL[3],
    ];
    const context = await setup({ annual });
    await context.repos.splits.save(
      context.id,
      [{ effectiveDate: '2020-08-28', ratioFrom: dec('1'), ratioTo: dec('4') }],
      provenance('alpha_vantage'),
    );
    const table = (await context.useCase.financials(context.id, 'FY')) as MetricTableView;
    expect(cell(table, 'eps_diluted', 0)).toMatchObject({
      value: null,
      status: 'missing',
      reason: 'MISSING_INPUT',
    });
    expect(cell(table, 'eps_diluted', 0).reasonHu).toMatch(/felosztás-igazítás/);
  });
});

describe('GetStockAnalysis – rövid lejáratú adósság a részeiből (T-07-15)', () => {
  it('kereskedelmi papír + rövid lejáratú rész → rövid és teljes adósság, EV; a közölt DebtCurrent az elsődleges', async () => {
    const annual = [
      period(
        { year: 2026, endDate: '2026-09-26' },
        {
          bs: {
            commercial_paper: '2000',
            current_portion_long_term_debt: '10000',
            long_term_debt: '68000',
            cash_and_equivalents: '36000',
            shares_outstanding: '100',
          },
        },
      ),
    ];
    const { id, useCase } = await setup({ annual, price: '300' });
    const balance = (await useCase.balanceSheet(id, 'FY')) as MetricTableView;
    expect(cell(balance, 'short_term_debt')).toMatchObject({ value: '12000', status: 'derived' });
    expect(cell(balance, 'short_term_debt').inputs.map((input) => input.labelHu)).toEqual(
      expect.arrayContaining([
        'Kereskedelmi papír',
        'Hosszú lejáratú adósság rövid lejáratú része',
      ]),
    );
    expect(cell(balance, 'total_debt').value).toBe('80000');
    expect(cell(balance, 'net_debt').value).toBe('44000');
    const ev = metric((await useCase.valuation(id))?.metrics ?? [], 'enterprise_value');
    expect(ev.value).toBe('74000'); // 30 000 + 80 000 − 36 000

    const reported = [
      period(
        { year: 2026, endDate: '2026-09-26' },
        { bs: { short_term_debt: '5000', commercial_paper: '2000', long_term_debt: '1' } },
      ),
    ];
    const second = await setup({ annual: reported });
    const table = (await second.useCase.balanceSheet(second.id, 'FY')) as MetricTableView;
    expect(cell(table, 'short_term_debt')).toMatchObject({ value: '5000', status: 'actual' });
  });
});
