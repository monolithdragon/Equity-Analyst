import { describe, expect, it } from 'vitest';
import { eur, expectFailure, okValue, usd } from '@/domain/formulas/test-helpers';
import type { Money } from '@/domain/shared/money';
import { createPeriod, type FiscalPeriod } from '@/domain/shared/period';
import { type QuarterlyValue, trailingTwelveMonths } from './ttm';

const END_DATES: Record<string, string> = { Q1: '03-31', Q2: '06-30', Q3: '09-30', Q4: '12-31' };
const quarter = (
  year: number,
  fiscalPeriod: FiscalPeriod,
  value: Money | null,
): QuarterlyValue => ({
  period: createPeriod({
    type: 'Q',
    fiscalPeriod,
    fiscalYear: year,
    startDate: null,
    endDate: `${year}-${END_DATES[fiscalPeriod]}`,
  }),
  value,
});

const FOUR_QUARTERS = [
  quarter(2025, 'Q3', usd('240')),
  quarter(2025, 'Q4', usd('250')),
  quarter(2026, 'Q1', usd('255')),
  quarter(2026, 'Q2', usd('260')),
];

describe('X-14 TTM', () => {
  it('dokumentált: forgalmi tétel 240 + 250 + 255 + 260 = 1005', () => {
    expect(okValue(trailingTwelveMonths(FOUR_QUARTERS, 'flow')).amount.toFixed()).toBe('1005');
  });
  it('a sorrend nem számít; a régebbi negyedévek kimaradnak', () => {
    const shuffled = [quarter(2025, 'Q2', usd('9999')), ...[...FOUR_QUARTERS].reverse()];
    expect(okValue(trailingTwelveMonths(shuffled, 'flow')).amount.toFixed()).toBe('1005');
  });
  it('állományi tétel: a legutóbbi negyedév értéke', () => {
    expect(okValue(trailingTwelveMonths(FOUR_QUARTERS, 'stock')).amount.toFixed()).toBe('260');
    expect(
      okValue(trailingTwelveMonths([quarter(2026, 'Q2', usd('-5'))], 'stock')).amount.toFixed(),
    ).toBe('-5');
  });
  it('< 4 egymást követő negyedév → MISSING_INPUT', () => {
    expectFailure(trailingTwelveMonths(FOUR_QUARTERS.slice(1), 'flow'), 'MISSING_INPUT');
    const gap = [
      quarter(2025, 'Q2', usd('1')),
      ...FOUR_QUARTERS.slice(1).filter((item) => item.period.fiscalPeriod !== 'Q4'),
    ];
    expectFailure(
      trailingTwelveMonths([...gap, quarter(2026, 'Q3', usd('1'))], 'flow'),
      'MISSING_INPUT',
    );
    expectFailure(trailingTwelveMonths([], 'flow'), 'MISSING_INPUT');
  });
  it('hiányzó negyedéves érték nem 0 → MISSING_INPUT', () => {
    const withMissing = [...FOUR_QUARTERS.slice(0, 3), quarter(2026, 'Q2', null)];
    expectFailure(trailingTwelveMonths(withMissing, 'flow'), 'MISSING_INPUT');
    expectFailure(trailingTwelveMonths(withMissing, 'stock'), 'MISSING_INPUT');
  });
  it('nem negyedéves időszak vagy ismétlődő negyedév → INVALID_INPUT; eltérő pénznem', () => {
    const annual: QuarterlyValue = {
      period: createPeriod({
        type: 'FY',
        fiscalPeriod: 'FY',
        fiscalYear: 2025,
        startDate: null,
        endDate: '2025-12-31',
      }),
      value: usd('1000'),
    };
    expectFailure(trailingTwelveMonths([annual], 'stock'), 'INVALID_INPUT');
    expectFailure(
      trailingTwelveMonths([...FOUR_QUARTERS, quarter(2026, 'Q2', usd('1'))], 'flow'),
      'INVALID_INPUT',
    );
    expectFailure(
      trailingTwelveMonths([...FOUR_QUARTERS.slice(0, 3), quarter(2026, 'Q2', eur('260'))], 'flow'),
      'CURRENCY_MISMATCH',
    );
  });
});
