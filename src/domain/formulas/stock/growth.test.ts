import { describe, expect, it } from 'vitest';
import { createPeriod } from '@/domain/shared/period';
import { eur, expectFailure, okValue, usd, warningCodes } from '../test-helpers';
import { growthRate, operatingLeverage, operatingLeverageSeries } from './growth';

const fy = (year: number) =>
  createPeriod({
    type: 'FY',
    fiscalPeriod: 'FY',
    fiscalYear: year,
    startDate: null,
    endDate: `${year}-12-31`,
  });
const q = (year: number, quarter: 'Q1' | 'Q2') =>
  createPeriod({
    type: 'Q',
    fiscalPeriod: quarter,
    fiscalYear: year,
    startDate: null,
    endDate: `${year}-0${quarter === 'Q1' ? 3 : 6}-30`,
  });

describe('S-09 / S-10 / S-11 Growth Rate', () => {
  it('dokumentált: EPS 2.0 → 2.2 = 0.1; árbevétel 800 → 1000 = 0.25; nettó eredmény 100 → 110 = 0.1', () => {
    expect(okValue(growthRate('S-09', usd('2.2'), usd('2.0'))).toFixed()).toBe('0.1');
    expect(okValue(growthRate('S-10', usd('1000'), usd('800'))).toFixed()).toBe('0.25');
    expect(okValue(growthRate('S-11', usd('110'), usd('100'))).toFixed()).toBe('0.1');
  });
  it.each([
    ['0.5', '-1', 'TURNAROUND'],
    ['-0.5', '-1', 'LOSS_NARROWED'],
    ['-2', '-1', 'LOSS_WIDENED'],
    ['1', '0', 'TURNAROUND'],
    ['-1', '0', 'LOSS_WIDENED'],
  ])('nem pozitív bázis: %s / %s → NEGATIVE_BASE + %s', (current, previous, context) => {
    expect(growthRate('S-09', usd(current), usd(previous))).toMatchObject({
      ok: false,
      reason: 'NEGATIVE_BASE',
      context,
    });
  });
  it('nyereségből veszteség: érvényes negatív növekedés TO_LOSS figyelmeztetéssel', () => {
    const result = growthRate('S-11', usd('-50'), usd('100'));
    expect(okValue(result).toFixed()).toBe('-1.5');
    expect(warningCodes(result)).toEqual(['TO_LOSS']);
  });
  it('nulla növekedés; hiányzó adat nem 0; eltérő pénznem', () => {
    expect(okValue(growthRate('S-10', usd('800'), usd('800'))).toFixed()).toBe('0');
    expectFailure(growthRate('S-10', null, usd('800')), 'MISSING_INPUT');
    expectFailure(growthRate('S-10', eur('1000'), usd('800')), 'CURRENCY_MISMATCH');
  });
  it('időszakok: FY ↔ FY és Q2 ↔ előző évi Q2 rendben; eltérő hossz vagy sorrend → PERIOD_MISMATCH', () => {
    expect(
      growthRate('S-10', usd('1000'), usd('800'), { current: fy(2026), previous: fy(2025) }).ok,
    ).toBe(true);
    expect(
      growthRate('S-10', usd('1000'), usd('800'), {
        current: q(2026, 'Q2'),
        previous: q(2025, 'Q2'),
      }).ok,
    ).toBe(true);
    expectFailure(
      growthRate('S-10', usd('1000'), usd('800'), {
        current: q(2026, 'Q2'),
        previous: q(2026, 'Q1'),
      }),
      'PERIOD_MISMATCH',
    );
    expectFailure(
      growthRate('S-10', usd('1000'), usd('800'), { current: fy(2026), previous: q(2025, 'Q2') }),
      'PERIOD_MISMATCH',
    );
    expectFailure(
      growthRate('S-10', usd('1000'), usd('800'), { current: fy(2025), previous: fy(2026) }),
      'PERIOD_MISMATCH',
    );
  });
  it('szélsőséges: százszoros növekedés', () => {
    expect(okValue(growthRate('S-10', usd('100000'), usd('1000'))).toFixed()).toBe('99');
  });
});

describe('S-46 Operating Leverage', () => {
  it('dokumentált: OI 100 → 150 (+50%), árbevétel 800 → 1000 (+25%) → 2', () => {
    expect(
      okValue(operatingLeverage(usd('1000'), usd('800'), usd('150'), usd('100'))).toFixed(),
    ).toBe('2');
  });
  it('|%ΔRevenue| < 0.01 → NOT_MEANINGFUL; nem pozitív bázis → NEGATIVE_BASE', () => {
    expectFailure(
      operatingLeverage(usd('1005'), usd('1000'), usd('150'), usd('100')),
      'NOT_MEANINGFUL',
    );
    expectFailure(
      operatingLeverage(usd('1000'), usd('800'), usd('150'), usd('-10')),
      'NEGATIVE_BASE',
    );
    expectFailure(
      operatingLeverage(usd('1000'), usd('0'), usd('150'), usd('100')),
      'NEGATIVE_BASE',
    );
  });
  it('csökkenő árbevétel és eredmény; hiányzó adat', () => {
    expect(
      okValue(operatingLeverage(usd('900'), usd('1000'), usd('80'), usd('100'))).toFixed(),
    ).toBe('2');
    expectFailure(operatingLeverage(usd('900'), null, usd('80'), usd('100')), 'MISSING_INPUT');
  });
  it('sorozat: medián és min–max legalább 3 érvényes évpárnál', () => {
    const series = okValue(
      operatingLeverageSeries([
        { revenue: usd('800'), operatingIncome: usd('100') },
        { revenue: usd('1000'), operatingIncome: usd('150') },
        { revenue: usd('1100'), operatingIncome: usd('180') },
        { revenue: usd('1210'), operatingIncome: usd('189') },
        { revenue: usd('1215'), operatingIncome: usd('190') },
      ]),
    );
    expect(series.pairs).toHaveLength(4);
    expect(series.validPairCount).toBe(3);
    expect(series.summary?.median.toFixed()).toBe('2');
    expect(series.summary?.min.toFixed()).toBe('0.5');
    expect(series.summary?.max.toFixed()).toBe('2');
    expectFailure(series.pairs[3], 'NOT_MEANINGFUL');
  });
  it('sorozat: < 3 érvényes pár → nincs értékelés, figyelmeztetés; < 2 év → INVALID_INPUT', () => {
    const short = operatingLeverageSeries([
      { revenue: usd('800'), operatingIncome: usd('100') },
      { revenue: usd('1000'), operatingIncome: usd('150') },
    ]);
    expect(okValue(short).summary).toBeNull();
    expect(warningCodes(short)).toEqual(['INSUFFICIENT_PAIRS']);
    expectFailure(
      operatingLeverageSeries([{ revenue: usd('800'), operatingIncome: usd('100') }]),
      'INVALID_INPUT',
    );
  });
  it('sorozat: páros számú érvényes pár mediánja a két középső átlaga', () => {
    const series = okValue(
      operatingLeverageSeries([
        { revenue: usd('100'), operatingIncome: usd('100') },
        { revenue: usd('110'), operatingIncome: usd('110') },
        { revenue: usd('121'), operatingIncome: usd('132') },
        { revenue: usd('133.1'), operatingIncome: usd('171.6') },
        { revenue: usd('146.41'), operatingIncome: usd('240.24') },
      ]),
    );
    expect(series.summary?.median.toFixed()).toBe('2.5');
  });
});
