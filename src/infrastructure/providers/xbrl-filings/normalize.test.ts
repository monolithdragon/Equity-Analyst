import { describe, expect, it } from 'vitest';
import {
  type ExtractWithSource,
  extractFiling,
  filingDate,
  mergeFilingExtracts,
  parseXbrlPeriod,
  selectFilings,
} from './normalize';
import type { Filing, XbrlJson } from './schemas';

const DOC = { documentType: 'https://xbrl.org/2021/xbrl-json' } as const;
const FY25 = '2025-01-01T00:00:00/2026-01-01T00:00:00';
const FY24 = '2024-01-01T00:00:00/2025-01-01T00:00:00';
const END25 = '2026-01-01T00:00:00';

const fact = (
  concept: string,
  period: string,
  value: string | number | null,
  unit = 'iso4217:EUR',
  extra = {},
) => ({
  value,
  dimensions: { concept: `ifrs-full:${concept}`, entity: 'scheme:X', period, unit, ...extra },
});

function report(...facts: unknown[]): XbrlJson {
  return {
    documentInfo: DOC,
    facts: Object.fromEntries(facts.map((f, index) => [`f${index}`, f])),
  };
}

const filing = (id: string, attributes: Partial<Filing['attributes']>): Filing => ({
  id,
  attributes: {
    period_end: '2025-12-31',
    json_url: `/x/${id}-en.json`,
    error_count: 0,
    published: '2026-04-01 10:00:00',
    ...attributes,
  },
});

describe('parseXbrlPeriod', () => {
  it.each([
    [FY25, { start: '2025-01-01', end: '2025-12-31' }],
    [END25, { start: null, end: '2025-12-31' }],
    ['2025-12-31', { start: null, end: '2025-12-31' }],
    ['2025-12-31T23:59:59', { start: null, end: '2025-12-31' }],
    ['2024-03-01T00:00:00', { start: null, end: '2024-02-29' }],
  ])('%s → %j (a záró éjfél kizáró)', (input, expected) => {
    expect(parseXbrlPeriod(input)).toEqual(expected);
  });

  it.each([
    '',
    'garbage',
    '2025-13-01',
    'a/b/c',
    '2025-01-01T12:00:00/2026-01-01T00:00:00',
    '2026-01-01/2025-01-01',
  ])('érvénytelen: %j → null', (input) => {
    expect(parseXbrlPeriod(input)).toBeNull();
  });
});

describe('selectFilings', () => {
  it('fordulónaponként egy: kevesebb hiba → angol → később közzétett; json_url nélkül kimarad', () => {
    const selected = selectFilings([
      filing('hu', { json_url: '/x/hu-hu.json' }),
      filing('en', {}),
      filing('en-errors', { error_count: 3 }),
      filing('2024-old', { period_end: '2024-12-31', published: '2025-01-01 00:00:00' }),
      filing('2024-new', { period_end: '2024-12-31', published: '2025-06-01 00:00:00' }),
      filing('2023-nojson', { period_end: '2023-12-31', json_url: null }),
      filing('abs-url', { period_end: '2022-12-31', json_url: 'https://evil.example/x.json' }),
    ]);
    expect(selected.map((f) => f.id)).toEqual(['en', '2024-new']);
  });

  it('filingDate: published, ennek hiányában date_added; érvénytelennél null', () => {
    expect(filingDate(filing('a', {}))).toBe('2026-04-01');
    expect(
      filingDate(filing('b', { published: null, date_added: '2026-11-18 16:52:36.960404' })),
    ).toBe('2026-11-18');
    expect(filingDate(filing('c', { published: null, date_added: null }))).toBeNull();
  });
});

describe('extractFiling', () => {
  it('csak a dimenzió nélküli ifrs-full tények; a tengelyes, nyelvi és saját taxonómiás tények kimaradnak', () => {
    const extract = extractFiling(
      report(
        fact('ProfitLoss', FY25, '100.0'),
        fact('Equity', END25, '500.0'),
        fact('Equity', END25, '7.0', 'iso4217:EUR', {
          'ifrs-full:ComponentsOfEquityAxis': 'ifrs-full:RetainedEarningsMember',
        }),
        {
          value: 'Text',
          dimensions: {
            concept: 'ifrs-full:Revenue',
            entity: 'scheme:X',
            period: FY25,
            language: 'en',
          },
        },
        {
          value: '999.0',
          dimensions: {
            concept: 'otp:Revenue',
            entity: 'scheme:X',
            period: FY25,
            unit: 'iso4217:EUR',
          },
        },
      ),
    );
    const period = extract?.periods.get('2025-12-31');
    expect(period?.lines.get('total_equity')?.value.toFixed()).toBe('500');
    expect(period?.lines.has('revenue')).toBe(false);
  });

  it('egységek: pénz, részvényenkénti, darab; a kiáramlás-sor abszolút értéke', () => {
    const period = extractFiling(
      report(
        fact('ProfitLoss', FY25, '100.0'),
        fact('BasicEarningsLossPerShare', FY25, '4435.0', 'iso4217:EUR/xbrli:shares'),
        fact('WeightedAverageShares', FY25, 2600000, 'xbrli:shares'),
        fact('IncomeTaxesPaidRefundClassifiedAsOperatingActivities', FY25, '-12.5'),
      ),
    )?.periods.get('2025-12-31');
    expect(period?.lines.get('eps_basic')?.value.toFixed()).toBe('4435');
    expect(period?.lines.get('weighted_shares_basic')?.value.toFixed()).toBe('2600000');
    expect(period?.lines.get('income_taxes_paid')?.value.toFixed()).toBe('12.5');
  });

  it('ugyanarra a sorra ellentmondó értékek egy jelentésen belül → nincs adat (null), az azonos ismétlés rendben', () => {
    const period = extractFiling(
      report(
        fact('ProfitLoss', FY25, '100.0'),
        fact('ProfitLoss', FY25, '100'),
        fact('Assets', END25, '1.0'),
        fact('Assets', END25, '2.0'),
      ),
    )?.periods.get('2025-12-31');
    expect(period?.lines.get('net_income')?.value.toFixed()).toBe('100');
    expect(period?.lines.has('total_assets')).toBe(false);
  });

  it('a beszámolási pénznem a leggyakoribb; a más pénznemű tények kimaradnak', () => {
    const extract = extractFiling(
      report(
        fact('ProfitLoss', FY25, '100.0'),
        fact('Assets', END25, '5.0'),
        fact('ProfitLoss', FY25, '90.0', 'iso4217:USD'),
      ),
    );
    expect(extract?.currency).toBe('EUR');
    expect(extract?.periods.get('2025-12-31')?.lines.get('net_income')?.value.toFixed()).toBe(
      '100',
    );
  });

  it('nem éves időszak és horgony nélküli időszak nem kerül be; pénzegység nélkül null', () => {
    const extract = extractFiling(
      report(
        fact('ProfitLoss', '2025-01-01T00:00:00/2025-07-01T00:00:00', '50.0'),
        fact('CashFlowsFromUsedInOperatingActivities', FY24, '7.0'),
        fact('ProfitLoss', FY25, '100.0'),
      ),
    );
    expect([...(extract?.periods.keys() ?? [])]).toEqual(['2025-12-31']);
    expect(
      extractFiling(report(fact('WeightedAverageShares', FY25, '1', 'xbrli:shares'))),
    ).toBeNull();
  });

  it('a sémának nem megfelelő tényt kihagyja', () => {
    const extract = extractFiling(
      report(fact('ProfitLoss', FY25, '100.0'), { value: 1 }, fact('Assets', END25, 'N/A')),
    );
    expect(extract?.periods.get('2025-12-31')?.lines.has('total_assets')).toBe(false);
  });
});

describe('mergeFilingExtracts', () => {
  const extract = (facts: unknown[], sourceRef: string, filedAt: string): ExtractWithSource => {
    const result = extractFiling(report(...facts));
    if (!result) throw new Error('üres kinyerés');
    return { extract: result, sourceRef, filedAt };
  };

  it('az újabb jelentés értéke érvényes; ha a régebbi mást közölt → isRestated; a régebbi a hiányt pótolja', () => {
    const newer = extract(
      [fact('ProfitLoss', FY25, '120.0'), fact('ProfitLoss', FY24, '110.0')],
      'NEW',
      '2026-04-01',
    );
    const older = extract(
      [fact('ProfitLoss', FY24, '100.0'), fact('Assets', '2025-01-01T00:00:00', '900.0')],
      'OLD',
      '2025-04-01',
    );

    const periods = mergeFilingExtracts([newer, older], 5);

    expect(periods.map((p) => [p.period.fiscalYear, p.isRestated, p.sourceRef])).toEqual([
      [2025, false, 'NEW'],
      [2024, true, 'NEW'],
    ]);
    expect(periods[1]?.incomeStatement.net_income?.toFixed()).toBe('110');
    expect(periods[1]?.balanceSheet.total_assets?.toFixed()).toBe('900');
  });

  it('a legújabb jelentés pénznemétől eltérő jelentés kimarad; a limit érvényesül', () => {
    const eur = extract([fact('ProfitLoss', FY25, '1.0')], 'EUR', '2026-04-01');
    const usd = extract([fact('ProfitLoss', FY24, '2.0', 'iso4217:USD')], 'USD', '2025-04-01');
    expect(mergeFilingExtracts([eur, usd], 5).map((p) => p.sourceRef)).toEqual(['EUR']);
    expect(mergeFilingExtracts([], 5)).toEqual([]);
    const two = extract(
      [fact('ProfitLoss', FY25, '1.0'), fact('ProfitLoss', FY24, '1.0')],
      'A',
      '2026-04-01',
    );
    expect(mergeFilingExtracts([two], 1)).toHaveLength(1);
  });

  it('érvénytelen pénzügyi évű (1900 előtti) időszak kimarad', () => {
    const old = extract(
      [fact('ProfitLoss', '1899-01-01T00:00:00/1900-01-01T00:00:00', '1.0')],
      'X',
      '1900-04-01',
    );
    expect(mergeFilingExtracts([old], 5)).toEqual([]);
  });
});
