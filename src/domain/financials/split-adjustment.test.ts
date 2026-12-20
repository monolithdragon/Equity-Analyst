import { describe, expect, it } from 'vitest';
import { d, expectFailure, okValue, usd, warningCodes } from '@/domain/formulas/test-helpers';
import {
  isShareSplit,
  type ShareObservation,
  splitAdjustedPerShare,
  splitAdjustedShares,
  splitAdjustedPrices,
  splitAdjustmentFactor,
  type StockSplit,
} from './split-adjustment';

const split = (date: string, to: string, from = '1'): StockSplit => ({
  date,
  ratioFrom: d(from),
  ratioTo: d(to),
});
const obs = (endDate: string, shares: string | null): ShareObservation => ({
  endDate,
  shares: shares === null ? null : d(shares),
});

/** Az AAPL valós adatai (SEC, hígított súlyozott részvényszám) és a 2020-08-28-i 4:1 felosztás. */
const AAPL = [
  obs('2017-09-30', '5251692000'), // a felosztás előtti bejelentésből, nem igazított
  obs('2018-09-29', '20000435000'), // a felosztás utáni bejelentésből, már igazított
  obs('2019-09-28', '18595651000'),
  obs('2020-09-26', '17528214000'),
  obs('2021-09-25', '16864919000'),
];
const AAPL_SPLIT = [split('2020-08-28', '4')];
const AS_OF = '2026-12-20';

describe('isShareSplit', () => {
  it('valódi felosztás: 2:1, 3:2, 4:1, 7:1, fordított 1:10; nem felosztás: 1,046 (leválás), 1:1, hibás', () => {
    expect(isShareSplit(split('2020-01-01', '2'))).toBe(true);
    expect(isShareSplit(split('2020-01-01', '3', '2'))).toBe(true);
    expect(isShareSplit(split('2020-01-01', '4'))).toBe(true);
    expect(isShareSplit(split('2020-01-01', '7'))).toBe(true);
    expect(isShareSplit(split('2020-01-01', '0.1'))).toBe(true);
    expect(isShareSplit(split('2021-11-04', '1.0460'))).toBe(false);
    expect(isShareSplit(split('2020-01-01', '1'))).toBe(false);
    expect(isShareSplit(split('2020-01-01', '3.14159'))).toBe(false);
    expect(isShareSplit(split('2020-01-01', '0'))).toBe(false);
  });
});

describe('X-16 splitAdjustmentFactor', () => {
  it('AAPL FY 2017: a forrás nem igazított → 4, figyelmeztetéssel, a bemenetek visszakövethetők', () => {
    const result = splitAdjustmentFactor(AAPL[0], AAPL, AAPL_SPLIT, AS_OF);
    expect(okValue(result).toFixed()).toBe('4');
    expect(warningCodes(result)).toEqual(['SPLIT_ADJUSTED']);
    expect(result.inputs).toMatchObject({
      periodShares: '5251692000',
      'split_2020-08-28': '4',
      'referenceShares_2020-09-26': '17528214000',
      factor: '4',
    });
  });

  it('AAPL FY 2018 / 2019: a forrás már igazított → 1; a felosztás utáni időszak → 1, figyelmeztetés nélkül', () => {
    expect(okValue(splitAdjustmentFactor(AAPL[1], AAPL, AAPL_SPLIT, AS_OF)).toFixed()).toBe('1');
    expect(okValue(splitAdjustmentFactor(AAPL[2], AAPL, AAPL_SPLIT, AS_OF)).toFixed()).toBe('1');
    const after = splitAdjustmentFactor(AAPL[3], AAPL, AAPL_SPLIT, AS_OF);
    expect(okValue(after).toFixed()).toBe('1');
    expect(warningCodes(after)).toEqual([]);
  });

  it('nincs felosztás utáni időszak → a forrás nem igazíthatott → igazítunk; jövőbeli felosztás nem számít', () => {
    const early = AAPL.slice(0, 1);
    expect(okValue(splitAdjustmentFactor(early[0], early, AAPL_SPLIT, AS_OF)).toFixed()).toBe('4');
    expect(
      okValue(splitAdjustmentFactor(early[0], early, AAPL_SPLIT, '2019-01-01')).toFixed(),
    ).toBe('1');
  });

  it('két felosztás (2:1, majd 3:1), egyik sem igazított → 6; az árigazítás (1,046) kimarad', () => {
    const history = [obs('2010-12-31', '100'), obs('2012-12-31', '200'), obs('2015-12-31', '600')];
    const splits = [
      split('2011-06-01', '2'),
      split('2014-06-01', '3'),
      split('2013-01-01', '1.046'),
    ];
    const first = splitAdjustmentFactor(history[0], [history[0]], splits, AS_OF);
    expect(okValue(first).toFixed()).toBe('6');
    // A 2012-es időszak már a 2:1 után van; a 3:1-hez a 2015-ös referencia: 200 × 3 = 600 → igazítani kell.
    expect(okValue(splitAdjustmentFactor(history[1], history, splits, AS_OF)).toFixed()).toBe('3');
    // A 2010-es időszak: a 2:1-hez a 2012-es referencia (200 ≈ 100 × 2), a 3:1-hez a 2015-ös (600 ≈ 200 × 3).
    expect(okValue(splitAdjustmentFactor(history[0], history, splits, AS_OF)).toFixed()).toBe('6');
  });

  it('fordított felosztás (1:10): 1000 → 100 részvény; a régi időszak szorzója 0,1', () => {
    const history = [obs('2020-12-31', '1000'), obs('2022-12-31', '100')];
    const result = splitAdjustmentFactor(
      history[0],
      history,
      [split('2021-06-01', '1', '10')],
      AS_OF,
    );
    expect(okValue(result).toFixed()).toBe('0.1');
  });

  it('ellenőrizni kellene, de hiányzik az időszak részvényszáma → MISSING_INPUT (nem találgat)', () => {
    expectFailure(
      splitAdjustmentFactor(obs('2017-09-30', null), AAPL, AAPL_SPLIT, AS_OF),
      'MISSING_INPUT',
    );
  });
});

describe('X-16 alkalmazása', () => {
  const factor = splitAdjustmentFactor(AAPL[0], AAPL, AAPL_SPLIT, AS_OF);
  it('EPS ÷ szorzó (9,21 → 2,3025), részvényszám × szorzó; a bemenetek és a figyelmeztetés öröklődnek', () => {
    const eps = splitAdjustedPerShare(usd('9.21'), factor);
    expect(okValue(eps).amount.toFixed()).toBe('2.3025');
    expect(eps.inputs).toMatchObject({ reportedValue: '9.21', factor: '4' });
    expect(warningCodes(eps)).toEqual(['SPLIT_ADJUSTED']);
    expect(okValue(splitAdjustedShares(d('5251692000'), factor)).toFixed()).toBe('21006768000');
  });
  it('hiányzó érték → MISSING_INPUT; a szorzó hibája továbbadódik', () => {
    expectFailure(splitAdjustedPerShare(null, factor), 'MISSING_INPUT');
    const broken = splitAdjustmentFactor(obs('2017-09-30', null), AAPL, AAPL_SPLIT, AS_OF);
    expectFailure(splitAdjustedShares(d('1'), broken), 'MISSING_INPUT');
  });
});

describe('X-16 árfolyam-idősorra', () => {
  const p = (date: string, value: string) => ({ date, value: d(value) });
  it('nem igazított sor (ugrás a felosztás napján) → a korábbi pontok ÷ szorzó; az alkalmazott felosztás visszajön', () => {
    const series = [
      p('2007-12-07', '160'),
      p('2007-12-14', '164'),
      p('2007-12-21', '41'),
      p('2008-01-04', '40'),
    ];
    const result = splitAdjustedPrices(series, [split('2007-12-18', '4')]);
    expect(result.points.map((point) => point.value.toFixed())).toEqual(['40', '41', '41', '40']);
    expect(result.applied.map((item) => item.date)).toEqual(['2007-12-18']);
  });
  it('már igazított sor (nincs ugrás) → változatlan; a felosztást nem fedő sor → változatlan; árigazítás kimarad', () => {
    const adjustedAlready = [p('2020-08-27', '125'), p('2020-08-31', '129')];
    expect(splitAdjustedPrices(adjustedAlready, [split('2020-08-31', '4')]).applied).toEqual([]);
    const after = [p('2021-01-04', '130'), p('2021-01-05', '131')];
    expect(
      splitAdjustedPrices(after, [split('2020-08-31', '4')]).points.map((x) => x.value.toFixed()),
    ).toEqual(['130', '131']);
    const spinOff = [p('2021-11-03', '100'), p('2021-11-04', '95.6')];
    expect(splitAdjustedPrices(spinOff, [split('2021-11-04', '1.046')]).applied).toEqual([]);
  });
  it('két felosztás (2:1, majd 3:1), mindkettő nem igazított → a legrégebbi pont ÷ 6', () => {
    const series = [p('2010-01-01', '600'), p('2011-01-01', '300'), p('2012-01-01', '100')];
    const result = splitAdjustedPrices(series, [
      split('2010-06-01', '2'),
      split('2011-06-01', '3'),
    ]);
    expect(result.points.map((point) => point.value.toFixed())).toEqual(['100', '100', '100']);
    expect(result.applied.map((item) => item.date)).toEqual(['2010-06-01', '2011-06-01']);
  });
});
