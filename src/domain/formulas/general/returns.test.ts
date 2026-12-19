import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/shared/errors';
import { d, eur, expectClose, expectFailure, okValue, usd, warningCodes } from '../test-helpers';
import {
  chainReturns,
  findStartObservation,
  periodReturn,
  periodReturnForRange,
  type PricePoint,
  rangeStartDate,
  realReturn,
  simpleTotalReturn,
  weightedReturn,
} from './returns';

const component = (weight: string | null, value: string | null) => ({
  weight: weight === null ? null : d(weight),
  return: value === null ? null : d(value),
});

describe('S-33 / E-01 Weighted Return', () => {
  it('dokumentált: 0.6 × 0.10 + 0.4 × (−0.05) = 0.04', () => {
    expect(
      okValue(weightedReturn([component('0.6', '0.10'), component('0.4', '-0.05')])).toFixed(),
    ).toBe('0.04');
  });
  it('S-33 ugyanazt a függvényt használja', () => {
    const result = weightedReturn([component('1', '0.05')], { formulaId: 'S-33' });
    expect(result).toMatchObject({ ok: true, formulaId: 'S-33' });
  });
  it('nulla hozam és nulla súly megengedett', () => {
    expect(okValue(weightedReturn([component('1', '0'), component('0', '0.5')])).toFixed()).toBe(
      '0',
    );
  });
  it('negatív súly → INVALID_INPUT; −100% alatti hozam → INVALID_INPUT', () => {
    expectFailure(
      weightedReturn([component('1.5', '0.1'), component('-0.5', '0.1')]),
      'INVALID_INPUT',
    );
    expectFailure(weightedReturn([component('1', '-1.5')]), 'INVALID_INPUT');
  });
  it('hiányzó elem vagy üres lista → MISSING_INPUT', () => {
    expectFailure(weightedReturn([component('1', null)]), 'MISSING_INPUT');
    expectFailure(weightedReturn([]), 'MISSING_INPUT');
  });
  it('a súlyösszeg ≠ 1 → INVALID_INPUT; normalize esetén figyelmeztetéssel normalizál', () => {
    const components = [component('0.3', '0.10'), component('0.2', '-0.05')];
    expectFailure(weightedReturn(components), 'INVALID_INPUT');
    const normalized = weightedReturn(components, { normalize: true });
    expect(okValue(normalized).toFixed()).toBe('0.04');
    expect(warningCodes(normalized)).toEqual(['WEIGHTS_NORMALIZED']);
    expectFailure(weightedReturn([component('0', '0.1')], { normalize: true }), 'ZERO_DENOMINATOR');
  });
  it('kerekítés: a tűrésen (1e-6) belüli súlyösszeg elfogadott', () => {
    expect(
      okValue(weightedReturn([component('0.6000005', '0.1'), component('0.4', '0.1')])).toFixed(),
    ).toBe('0.10000005');
  });
});

describe('S-50 / E-11 Real Return', () => {
  it('dokumentált S-50: 1.08 / 1.03 − 1 = 0.048543689320…', () => {
    expectClose(okValue(realReturn(d('0.08'), d('0.03'))), '0.0485436893203883');
  });
  it('dokumentált E-11: 1.07 / 1.04 − 1 = 0.028846153846…', () => {
    expectClose(okValue(realReturn(d('0.07'), d('0.04'), 'E-11')), '0.0288461538461538');
  });
  it('nulla infláció → a nominális hozam; negatív infláció (defláció) érvényes', () => {
    expect(okValue(realReturn(d('0.05'), d('0'))).toFixed()).toBe('0.05');
    expectClose(okValue(realReturn(d('0'), d('-0.02'))), '0.0204081632653061');
  });
  it('hiányzó és hibás bemenet', () => {
    expectFailure(realReturn(null, d('0.03')), 'MISSING_INPUT');
    expectFailure(realReturn(d('0.05'), d('-1')), 'INVALID_INPUT');
    expectFailure(realReturn(d('-1.1'), d('0.03')), 'INVALID_INPUT');
  });
  it('szélsőséges: hiperinfláció', () => {
    expectClose(okValue(realReturn(d('10'), d('20'))), '-0.476190476190476');
  });
});

describe('E-10 Multi-Year Return', () => {
  it('dokumentált: [0.10, −0.05, 0.20] → R = 0.254, R_a ≈ 0.078365', () => {
    const result = okValue(chainReturns([d('0.10'), d('-0.05'), d('0.20')]));
    expect(result.cumulative.toFixed()).toBe('0.254');
    expectClose(result.annualized, '0.0783651533909359');
  });
  it('havi hozamok évesítése (12 periódus / év)', () => {
    const monthly = Array.from({ length: 6 }, () => d('0.01'));
    expectClose(okValue(chainReturns(monthly, d('12'))).annualized, '0.126825030131970');
  });
  it('nulla és −100% hozam', () => {
    expect(okValue(chainReturns([d('0'), d('0')])).cumulative.toFixed()).toBe('0');
    expect(okValue(chainReturns([d('-1'), d('0.5')])).annualized.toFixed()).toBe('-1');
  });
  it('hiányzó, üres és hibás bemenet', () => {
    expectFailure(chainReturns([d('0.1'), null]), 'MISSING_INPUT');
    expectFailure(chainReturns([]), 'MISSING_INPUT');
    expectFailure(chainReturns([d('-1.01')]), 'INVALID_INPUT');
    expectFailure(chainReturns([d('0.1')], d('0')), 'INVALID_INPUT');
  });
});

describe('E-13 Simple Total Return', () => {
  it('dokumentált: (11000 + 200 − 10000) / 10000 = 0.12', () => {
    expect(okValue(simpleTotalReturn(usd('10000'), usd('11000'), usd('200'))).toFixed()).toBe(
      '0.12',
    );
  });
  it('nulla kezdőérték → ZERO_DENOMINATOR; negatív → INVALID_INPUT', () => {
    expectFailure(simpleTotalReturn(usd('0'), usd('1'), usd('0')), 'ZERO_DENOMINATOR');
    expectFailure(simpleTotalReturn(usd('-1'), usd('1'), usd('0')), 'INVALID_INPUT');
    expectFailure(simpleTotalReturn(usd('1'), usd('-1'), usd('0')), 'INVALID_INPUT');
    expectFailure(simpleTotalReturn(usd('1'), usd('1'), usd('-1')), 'INVALID_INPUT');
  });
  it('veszteség negatív hozamot ad; hiányzó kifizetés nem 0', () => {
    expect(okValue(simpleTotalReturn(usd('100'), usd('80'), usd('0'))).toFixed()).toBe('-0.2');
    expectFailure(simpleTotalReturn(usd('100'), usd('80'), null), 'MISSING_INPUT');
  });
  it('eltérő pénznem → CURRENCY_MISMATCH', () => {
    expectFailure(simpleTotalReturn(usd('100'), eur('80'), usd('0')), 'CURRENCY_MISMATCH');
  });
});

describe('X-11 Period Return', () => {
  it('dokumentált: 100 → 112 = 0.12', () => {
    expect(okValue(periodReturn(d('100'), d('112'))).cumulative.toFixed()).toBe('0.12');
  });
  it('1 évnél hosszabb időszaknál évesít, egyébként nem', () => {
    const long = okValue(periodReturn(d('100'), d('121'), d('2')));
    expectClose(long.annualized, '0.1');
    expect(okValue(periodReturn(d('100'), d('110'), d('1'))).annualized).toBeNull();
  });
  it('nulla / negatív kezdőár, negatív záróár, nem pozitív év → INVALID_INPUT; hiányzó → MISSING_INPUT', () => {
    expectFailure(periodReturn(d('0'), d('1')), 'INVALID_INPUT');
    expectFailure(periodReturn(d('1'), d('-1')), 'INVALID_INPUT');
    expectFailure(periodReturn(d('1'), d('2'), d('0')), 'INVALID_INPUT');
    expectFailure(periodReturn(null, d('2')), 'MISSING_INPUT');
  });
  it('a záróár lehet 0 (−100%)', () => {
    expect(okValue(periodReturn(d('50'), d('0'))).cumulative.toFixed()).toBe('-1');
  });
});

describe('X-11 időszak-kezdőnapok és kezdőpont-választás', () => {
  it.each([
    ['1W', '2026-03-31', '2026-03-24'],
    ['1M', '2026-03-31', '2026-02-28'],
    ['3M', '2026-05-31', '2026-02-28'],
    ['6M', '2026-08-15', '2026-02-15'],
    ['1Y', '2024-02-29', '2023-02-28'],
    ['3Y', '2026-01-10', '2023-01-10'],
    ['5Y', '2026-01-10', '2021-01-10'],
    ['10Y', '2026-01-10', '2016-01-10'],
    ['YTD', '2026-06-30', '2025-12-31'],
  ] as const)('%s, záró nap %s → %s', (range, endDate, expected) => {
    expect(rangeStartDate(range, endDate)).toBe(expected);
  });
  it('érvénytelen dátum → DomainValidationError', () => {
    expect(() => rangeStartDate('1M', '2026-13-01')).toThrow(DomainValidationError);
  });

  const series: PricePoint[] = [
    { date: '2025-12-30', value: d('100') },
    { date: '2026-01-02', value: d('101') },
    { date: '2026-06-30', value: d('112') },
  ];
  it('a céldátumon vagy előtte lévő utolsó pontot választja (≤ 5 kereskedési nap)', () => {
    expect(findStartObservation(series, '2025-12-31')?.date).toBe('2025-12-30');
    expect(findStartObservation(series, '2026-01-02')?.date).toBe('2026-01-02');
  });
  it('nincs pont 5 kereskedési napon belül → null; nincs korábbi pont → null', () => {
    expect(findStartObservation(series, '2026-01-12')).toBeNull();
    expect(findStartObservation(series, '2025-01-01')).toBeNull();
  });
  it('YTD hozam a sorból; hiányzó kezdőpont → MISSING_INPUT', () => {
    expect(okValue(periodReturnForRange(series, 'YTD')).cumulative.toFixed()).toBe('0.12');
    expectFailure(periodReturnForRange(series, '5Y'), 'MISSING_INPUT');
    expectFailure(periodReturnForRange([], '1M'), 'MISSING_INPUT');
  });
  it('3 éves időszak évesítve', () => {
    const threeYears: PricePoint[] = [
      { date: '2023-06-30', value: d('100') },
      { date: '2026-06-30', value: d('133.1') },
    ];
    const result = okValue(periodReturnForRange(threeYears, '3Y'));
    expect(result.cumulative.toFixed()).toBe('0.331');
    expectClose(result.annualized, '0.0999760857531603');
  });
});
