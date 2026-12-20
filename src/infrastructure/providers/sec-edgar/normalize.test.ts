import { describe, expect, it } from 'vitest';
import type { StatementRequest } from '@/application/ports/financial-statements-provider';
import { normalizeCompanyFacts } from './normalize';
import type { CompanyFacts } from './schemas';

interface RawFact {
  start?: string;
  end: string;
  val: number;
  accn?: string;
  form?: string;
  filed?: string;
}

const fact = (raw: RawFact) => ({ accn: 'A-1', form: '10-K', filed: '2026-01-15', ...raw });

/** Szintetikus companyfacts: { taxonómia: { címke: { egység: tények } } }. */
function companyFacts(
  facts: Record<string, Record<string, Record<string, unknown[]>>>,
): CompanyFacts {
  return {
    cik: 1,
    entityName: 'Teszt',
    facts: Object.fromEntries(
      Object.entries(facts).map(([taxonomy, tags]) => [
        taxonomy,
        Object.fromEntries(Object.entries(tags).map(([tag, units]) => [tag, { units }])),
      ]),
    ),
  };
}

const FY2025 = { start: '2025-01-01', end: '2025-12-31' };
const FY2024 = { start: '2024-01-01', end: '2024-12-31' };
const ALL: StatementRequest = { periodTypes: ['FY', 'Q'], limit: 10 };

const revenue = (value: number, period = FY2025, extra: Partial<RawFact> = {}) =>
  fact({ ...period, val: value, ...extra });

function periodsOf(input: CompanyFacts, request: StatementRequest = ALL) {
  const result = normalizeCompanyFacts(input, request);
  if (!result.ok) throw new Error(`váratlan hiba: ${result.message}`);
  return result.statements.periods;
}

describe('normalizeCompanyFacts – több bejelentés ugyanarra az időszakra', () => {
  it('a legkésőbb bejelentett érték jut érvényre, és ha eltér, „módosított” (isRestated)', () => {
    const [period] = periodsOf(
      companyFacts({
        'us-gaap': {
          Revenues: {
            USD: [
              revenue(100, FY2025, { filed: '2026-02-01', accn: 'OLD' }),
              revenue(105, FY2025, { filed: '2027-02-01', accn: 'NEW', form: '10-K/A' }),
            ],
          },
        },
      }),
    );
    expect(period?.incomeStatement.revenue?.toFixed()).toBe('105');
    expect(period?.isRestated).toBe(true);
    expect(period?.sourceRef).toBe('NEW');
    expect(period?.filedAt).toBe('2027-02-01');
  });

  it('azonos érték több bejelentésben → nem módosított', () => {
    const [period] = periodsOf(
      companyFacts({
        'us-gaap': {
          Revenues: {
            USD: [
              revenue(100, FY2025, { filed: '2026-02-01' }),
              revenue(100, FY2025, { filed: '2027-02-01' }),
            ],
          },
        },
      }),
    );
    expect(period?.isRestated).toBe(false);
  });

  it('a 8-K (és más nem időszaki bejelentés) tényét kihagyja, akkor is, ha későbbi', () => {
    const [period] = periodsOf(
      companyFacts({
        'us-gaap': {
          Revenues: {
            USD: [revenue(100), revenue(999, FY2025, { form: '8-K', filed: '2027-05-01' })],
          },
        },
      }),
    );
    expect(period?.incomeStatement.revenue?.toFixed()).toBe('100');
    expect(period?.isRestated).toBe(false);
  });

  it('a sémának nem megfelelő tényt kihagyja (pl. szöveges érték)', () => {
    const [period] = periodsOf(
      companyFacts({
        'us-gaap': { Revenues: { USD: [revenue(100), { ...revenue(5), val: '5' }] } },
      }),
    );
    expect(period?.incomeStatement.revenue?.toFixed()).toBe('100');
  });
});

describe('normalizeCompanyFacts – időszakok', () => {
  it('ugyanaz a fordulónap eltérő kezdőnappal (SAP FY2017: 01-01 és 01-02) → egy időszak, a több sorral', () => {
    const periods = periodsOf(
      companyFacts({
        'us-gaap': {
          Revenues: {
            USD: [revenue(400), revenue(390, { start: '2025-01-02', end: '2025-12-31' })],
          },
          CostOfRevenue: { USD: [fact({ ...FY2025, val: 100 })] },
        },
      }),
    );
    expect(
      periods.map((p) => `${p.period.type}:${p.period.startDate}:${p.period.endDate}`),
    ).toEqual(['FY:2025-01-01:2025-12-31']);
  });

  it('a 6 és 9 hónapos halmozott (YTD) tény nem lesz időszak; a 3 hónapos igen', () => {
    const periods = periodsOf(
      companyFacts({
        'us-gaap': {
          Revenues: {
            USD: [
              revenue(400),
              revenue(100, { start: '2025-01-01', end: '2025-03-31' }, { form: '10-Q' }),
              revenue(200, { start: '2025-01-01', end: '2025-06-30' }, { form: '10-Q' }),
              revenue(300, { start: '2025-01-01', end: '2025-09-30' }, { form: '10-Q' }),
            ],
          },
        },
      }),
    );
    expect(periods.map((p) => `${p.period.fiscalPeriod}:${p.period.endDate}`)).toEqual([
      'FY:2025-12-31',
      'Q1:2025-03-31',
    ]);
  });

  it('52/53 hetes év: a január első hetében záruló év az előző évhez tartozik, a negyedévek ehhez számozódnak', () => {
    const periods = periodsOf(
      companyFacts({
        'us-gaap': {
          Revenues: {
            USD: [
              revenue(400, { start: '2025-01-05', end: '2026-01-03' }),
              revenue(90, { start: '2025-09-28', end: '2026-01-03' }, { form: '10-Q' }),
              revenue(80, { start: '2025-03-30', end: '2025-06-28' }, { form: '10-Q' }),
            ],
          },
        },
      }),
    );
    expect(periods.map((p) => [p.period.fiscalPeriod, p.period.fiscalYear])).toEqual([
      ['FY', 2025],
      ['Q4', 2025],
      ['Q2', 2025],
    ]);
  });

  it('januári évzárás (pl. kiskereskedők): az áprilisi negyedév a következő pénzügyi év Q1-e', () => {
    const periods = periodsOf(
      companyFacts({
        'us-gaap': {
          Revenues: {
            USD: [
              revenue(600, { start: '2025-02-01', end: '2026-01-31' }),
              revenue(150, { start: '2026-02-01', end: '2026-04-30' }, { form: '10-Q' }),
            ],
          },
        },
      }),
    );
    expect(periods.map((p) => [p.period.fiscalPeriod, p.period.fiscalYear])).toEqual([
      ['Q1', 2027],
      ['FY', 2026],
    ]);
  });

  it('az évzáráshoz nem illeszkedő negyedév és az érvénytelen (1900 előtti) év kimarad', () => {
    const periods = periodsOf(
      companyFacts({
        'us-gaap': {
          Revenues: {
            USD: [
              revenue(400),
              revenue(90, { start: '2025-12-01', end: '2026-02-28' }, { form: '10-Q' }),
              revenue(1, { start: '1899-01-01', end: '1899-12-31' }),
            ],
          },
        },
      }),
    );
    expect(periods.map((p) => p.period.endDate)).toEqual(['2025-12-31']);
  });

  it('a mérlegtény csak a pontos fordulónapra és csak instant tényként kerül be', () => {
    const [period] = periodsOf(
      companyFacts({
        'us-gaap': {
          Revenues: { USD: [revenue(100)] },
          Assets: {
            USD: [
              fact({ end: '2025-12-30', val: 1 }),
              fact({ start: '2025-01-01', end: '2025-12-31', val: 2 }),
              fact({ end: '2025-12-31', val: 3 }),
            ],
          },
        },
      }),
    );
    expect(period?.balanceSheet.total_assets?.toFixed()).toBe('3');
  });

  it('csak cash-flow tényekből álló időszak nem kerül be (nincs horgonyzó eredménysor)', () => {
    const periods = periodsOf(
      companyFacts({
        'us-gaap': {
          Revenues: { USD: [revenue(100)] },
          NetCashProvidedByUsedInOperatingActivities: { USD: [fact({ ...FY2024, val: 50 })] },
        },
      }),
    );
    expect(periods.map((p) => p.period.endDate)).toEqual(['2025-12-31']);
  });

  it('időszaktípus-szűrés és időszaktípusonkénti limit (zárónap szerint csökkenő)', () => {
    const input = companyFacts({
      'us-gaap': {
        Revenues: {
          USD: [
            revenue(1, { start: '2023-01-01', end: '2023-12-31' }),
            revenue(2, FY2024),
            revenue(3, FY2025),
            revenue(4, { start: '2025-10-01', end: '2025-12-31' }, { form: '10-Q' }),
          ],
        },
      },
    });
    expect(
      periodsOf(input, { periodTypes: ['FY'], limit: 2 }).map((p) => p.period.endDate),
    ).toEqual(['2025-12-31', '2024-12-31']);
  });
});

describe('normalizeCompanyFacts – pénznem, taxonómia, sorok', () => {
  it('a beszámolási pénznem a leggyakoribb; a kényelmi átszámítás (USD) kimarad', () => {
    const [period] = periodsOf(
      companyFacts({
        'ifrs-full': {
          Revenue: { EUR: [revenue(100), revenue(90, FY2024)], USD: [revenue(110)] },
          BasicEarningsLossPerShare: { 'EUR/shares': [revenue(1.5)], 'USD/shares': [revenue(1.6)] },
        },
      }),
    );
    expect(period?.currency).toBe('EUR');
    expect(period?.accountingStandard).toBe('IFRS');
    expect(period?.incomeStatement.revenue?.toFixed()).toBe('100');
    expect(period?.incomeStatement.eps_basic?.toFixed()).toBe('1.5');
  });

  it('a prioritási lista első talált címkéje adja az értéket; a forráscímke rögzül', () => {
    const [period] = periodsOf(
      companyFacts({
        'us-gaap': {
          RevenueFromContractWithCustomerExcludingAssessedTax: { USD: [revenue(100)] },
          Revenues: { USD: [revenue(120)] },
          ProfitLoss: { USD: [revenue(12)] },
          NetIncomeLoss: { USD: [revenue(10)] },
        },
      }),
    );
    expect(period?.incomeStatement.revenue?.toFixed()).toBe('120');
    expect(period?.lineSources.revenue).toBe('us-gaap:Revenues');
    expect(period?.incomeStatement.net_income?.toFixed()).toBe('12');
    expect(period?.incomeStatement.net_income_attributable_parent?.toFixed()).toBe('10');
  });

  it('minden sor jelen van; a hiányzó sor null (nem 0); a nem leképezett sorok (ebitda) nincsenek', () => {
    const [period] = periodsOf(companyFacts({ 'us-gaap': { Revenues: { USD: [revenue(100)] } } }));
    expect(period?.incomeStatement.gross_profit).toBeNull();
    expect(period?.balanceSheet.total_assets).toBeNull();
    expect(period?.cashFlow.capital_expenditure).toBeNull();
    expect(period?.incomeStatement).not.toHaveProperty('ebitda');
  });

  it('ha mindkét taxonómia van, a több horgonyzó ténnyel rendelkező nyer', () => {
    const [period] = periodsOf(
      companyFacts({
        'us-gaap': { Revenues: { USD: [revenue(1)] } },
        'ifrs-full': { Revenue: { EUR: [revenue(100), revenue(90, FY2024)] } },
      }),
    );
    expect(period?.accountingStandard).toBe('IFRS');
  });

  it('pontos decimális érték (nincs lebegőpontos zaj)', () => {
    const [period] = periodsOf(
      companyFacts({
        'us-gaap': {
          Revenues: { USD: [revenue(100)] },
          EarningsPerShareDiluted: { 'USD/shares': [revenue(0.1)] },
        },
      }),
    );
    expect(period?.incomeStatement.eps_diluted?.toFixed()).toBe('0.1');
  });
});

describe('normalizeCompanyFacts – NOT_FOUND', () => {
  it.each([
    [
      'nincs kimutatás-tény',
      companyFacts({
        dei: {
          EntityCommonStockSharesOutstanding: { shares: [fact({ end: '2025-12-31', val: 1 })] },
        },
      }),
    ],
    ['nincs pénzösszeg-egység', companyFacts({ 'us-gaap': { Revenues: { pure: [revenue(1)] } } })],
    [
      'nincs éves időszak',
      companyFacts({
        'us-gaap': {
          Revenues: {
            USD: [revenue(1, { start: '2025-01-01', end: '2025-03-31' }, { form: '10-Q' })],
          },
        },
      }),
    ],
  ])('%s', (_case, input) => {
    expect(normalizeCompanyFacts(input, ALL)).toMatchObject({ ok: false, code: 'NOT_FOUND' });
  });

  it('a kért időszaktípusból nincs adat', () => {
    const input = companyFacts({ 'us-gaap': { Revenues: { USD: [revenue(1)] } } });
    expect(normalizeCompanyFacts(input, { periodTypes: ['Q'], limit: 4 })).toMatchObject({
      ok: false,
      code: 'NOT_FOUND',
    });
  });
});
