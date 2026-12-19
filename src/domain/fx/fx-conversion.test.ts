import { describe, expect, it } from 'vitest';
import {
  d,
  EUR,
  eur,
  expectClose,
  expectFailure,
  GBP,
  GBX,
  HUF,
  okValue,
  USD,
  usd,
  warningCodes,
} from '@/domain/formulas/test-helpers';
import { money } from '@/domain/shared/money';
import { convert, crossRate, type FxRate, selectRate, toMainUnit } from './fx-conversion';

const rate = (from: typeof USD, to: typeof USD, value: string, date = '2026-01-15'): FxRate => ({
  from,
  to,
  date,
  rate: d(value),
});

describe('P-14 devizaátváltás', () => {
  it('dokumentált: 100 USD × 360.50 = 36050 HUF', () => {
    const result = convert(usd('100'), HUF, rate(USD, HUF, '360.50'));
    expect(okValue(result).amount.toFixed()).toBe('36050');
    expect(result).toMatchObject({ unit: { kind: 'money', currency: 'HUF' } });
  });
  it('dokumentált: 1250 GBX = 12.5 GBP (árfolyam nélkül); GBX → HUF a GBP-árfolyammal', () => {
    expect(toMainUnit(money('1250', GBX)).amount.toFixed()).toBe('12.5');
    expect(toMainUnit(usd('5')).currency).toBe(USD);
    expect(okValue(convert(money('1250', GBX), GBP, null)).amount.toFixed()).toBe('12.5');
    expect(okValue(convert(money('12.5', GBP), GBX, null)).amount.toFixed()).toBe('1250');
    expect(okValue(convert(money('1250', GBX), HUF, rate(GBP, HUF, '420'))).amount.toFixed()).toBe(
      '5250',
    );
  });
  it('azonos pénznem: változatlan; fordított irányú árfolyam (1 / rate)', () => {
    expect(okValue(convert(usd('7'), USD, null)).amount.toFixed()).toBe('7');
    expect(
      okValue(convert(money('36050', HUF), USD, rate(USD, HUF, '360.50'))).amount.toFixed(),
    ).toBe('100');
  });
  it('hiányzó árfolyam → MISSING_INPUT; nem illő árfolyam → CURRENCY_MISMATCH; nem pozitív → INVALID_INPUT', () => {
    expectFailure(convert(usd('100'), HUF, null), 'MISSING_INPUT');
    expectFailure(convert(usd('100'), HUF, rate(EUR, HUF, '400')), 'CURRENCY_MISMATCH');
    expectFailure(convert(usd('100'), HUF, rate(USD, HUF, '0')), 'INVALID_INPUT');
  });
  it('korábbi napi árfolyam → FX_RATE_FROM_PREVIOUS_DAY; negatív összeg is átváltható', () => {
    expect(warningCodes(convert(usd('1'), HUF, rate(USD, HUF, '360'), '2026-01-17'))).toEqual([
      'FX_RATE_FROM_PREVIOUS_DAY',
    ]);
    expect(warningCodes(convert(usd('1'), HUF, rate(USD, HUF, '360'), '2026-01-15'))).toEqual([]);
    expect(okValue(convert(usd('-2'), HUF, rate(USD, HUF, '360'))).amount.toFixed()).toBe('-720');
  });
});

describe('P-14 keresztárfolyam', () => {
  it('dokumentált: USD→HUF = EURHUF / EURUSD = 400 / 1.10 = 363.636363…', () => {
    const result = okValue(crossRate(rate(EUR, HUF, '400'), rate(EUR, USD, '1.10')));
    expect(result).toMatchObject({ from: USD, to: HUF, date: '2026-01-15' });
    expectClose(result.rate, '363.636363636364');
    expect(okValue(convert(eur('1'), EUR, null)).amount.toFixed()).toBe('1');
  });
  it('hiányzó, eltérő bázis, eltérő nap, nem pozitív árfolyam', () => {
    expectFailure(crossRate(null, rate(EUR, USD, '1.1')), 'MISSING_INPUT');
    expectFailure(crossRate(rate(EUR, HUF, '400'), null), 'MISSING_INPUT');
    expectFailure(crossRate(rate(EUR, HUF, '400'), rate(GBP, USD, '1.3')), 'CURRENCY_MISMATCH');
    expectFailure(
      crossRate(rate(EUR, HUF, '400'), rate(EUR, USD, '1.1', '2026-01-14')),
      'PERIOD_MISMATCH',
    );
    expectFailure(crossRate(rate(EUR, HUF, '400'), rate(EUR, USD, '0')), 'INVALID_INPUT');
  });
});

describe('P-14 árfolyam kiválasztása', () => {
  const rates = [
    rate(USD, HUF, '360', '2026-01-09'),
    rate(USD, HUF, '361', '2026-01-12'),
    rate(EUR, HUF, '400', '2026-01-15'),
  ];
  it('pontos nap figyelmeztetés nélkül; hétvégén az előző banki nap figyelmeztetéssel', () => {
    const exact = selectRate(rates, USD, HUF, '2026-01-12');
    expect(okValue(exact).rate.toFixed()).toBe('361');
    expect(warningCodes(exact)).toEqual([]);
    const weekend = selectRate(rates, USD, HUF, '2026-01-17');
    expect(okValue(weekend).date).toBe('2026-01-12');
    expect(warningCodes(weekend)).toEqual(['FX_RATE_FROM_PREVIOUS_DAY']);
  });
  it('5 napnál régebbi vagy nincs árfolyam → MISSING_INPUT', () => {
    expectFailure(selectRate(rates, USD, HUF, '2026-01-18'), 'MISSING_INPUT');
    expectFailure(selectRate(rates, GBP, HUF, '2026-01-15'), 'MISSING_INPUT');
    expectFailure(selectRate(rates, USD, HUF, '2026-01-01'), 'MISSING_INPUT');
  });
});
