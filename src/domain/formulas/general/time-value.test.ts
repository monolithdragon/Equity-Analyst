import { describe, expect, it } from 'vitest';
import {
  d,
  EUR,
  eur,
  expectClose,
  expectFailure,
  okValue,
  usd,
  warningCodes,
} from '../test-helpers';
import { compoundInterest, futureValue, presentValue } from './time-value';

describe('S-35 Present Value', () => {
  it('dokumentált: 1610.51 / 1.1^5 = 1000', () => {
    expect(okValue(presentValue(usd('1610.51'), d('0.1'), d('5'))).amount.toFixed()).toBe('1000');
  });
  it('nulla időszak és nulla ráta: az érték változatlan', () => {
    expect(okValue(presentValue(usd('500'), d('0.1'), d('0'))).amount.toFixed()).toBe('500');
    expect(okValue(presentValue(usd('500'), d('0'), d('10'))).amount.toFixed()).toBe('500');
  });
  it('negatív ráta (> −1) érvényes; negatív összeg is', () => {
    expectClose(okValue(presentValue(usd('90'), d('-0.1'), d('1'))).amount, '100');
    expect(okValue(presentValue(usd('-1610.51'), d('0.1'), d('5'))).amount.toFixed()).toBe('-1000');
  });
  it('hiányzó bemenet → MISSING_INPUT (nem 0)', () => {
    expectFailure(presentValue(null, d('0.1'), d('5')), 'MISSING_INPUT');
    expectFailure(presentValue(usd('1'), null, d('5')), 'MISSING_INPUT');
  });
  it('hibás bemenet: r ≤ −1 vagy n < 0 → INVALID_INPUT', () => {
    expectFailure(presentValue(usd('1'), d('-1'), d('5')), 'INVALID_INPUT');
    expectFailure(presentValue(usd('1'), d('0.1'), d('-1')), 'INVALID_INPUT');
  });
  it('szélsőséges: 100 év 10%-on', () => {
    expectClose(
      okValue(presentValue(usd('13780.61233982'), d('0.1'), d('100'))).amount,
      '1',
      '1e-8',
    );
  });
  it('kerekítés: köztes kerekítés nincs, tört időszak megengedett', () => {
    expectClose(okValue(presentValue(usd('110'), d('0.21'), d('0.5'))).amount, '100');
  });
  it('a pénznem megmarad', () => {
    expect(okValue(presentValue(eur('10'), d('0'), d('1'))).currency).toBe(EUR);
  });
});

describe('S-36 / E-02 Future Value', () => {
  it('dokumentált S-36: 1000 × 1.1^5 = 1610.51', () => {
    expect(okValue(futureValue(usd('1000'), d('0.1'), d('5'))).amount.toFixed()).toBe('1610.51');
  });
  it('dokumentált E-02: 10000 × 1.07^10 → 19671.51, feltételezés-jelöléssel', () => {
    const result = futureValue(usd('10000'), d('0.07'), d('10'), 'E-02');
    expect(okValue(result).amount.toDecimalPlaces(2).toFixed(2)).toBe('19671.51');
    expect(warningCodes(result)).toEqual(['ASSUMPTION_BASED']);
    expect(warningCodes(futureValue(usd('1'), d('0'), d('1')))).toEqual([]);
  });
  it('nulla és negatív ráta', () => {
    expect(okValue(futureValue(usd('1000'), d('0'), d('5'))).amount.toFixed()).toBe('1000');
    expect(okValue(futureValue(usd('1000'), d('-0.5'), d('1'))).amount.toFixed()).toBe('500');
  });
  it('hiányzó és hibás bemenet', () => {
    expectFailure(futureValue(usd('1'), d('0.1'), null), 'MISSING_INPUT');
    expectFailure(futureValue(usd('1'), d('-1.5'), d('1')), 'INVALID_INPUT');
    expectFailure(futureValue(usd('1'), d('0.1'), d('-2')), 'INVALID_INPUT');
  });
  it('szélsőséges: nagyon kicsi ráta, nagyon sok időszak', () => {
    expectClose(
      okValue(futureValue(usd('1'), d('0.000001'), d('1000000'))).amount,
      '2.718280469',
      '1e-9',
    );
  });
});

describe('S-49 Compound Interest', () => {
  it('dokumentált: 1000 × (1 + 0.06/12)^120 = 1819.396734… → 1819.40', () => {
    const value = okValue(compoundInterest(usd('1000'), d('0.06'), d('12'), d('10'))).amount;
    expectClose(value, '1819.39673403231');
    expect(value.toDecimalPlaces(2).toFixed(2)).toBe('1819.40');
  });
  it('nulla év és nulla kamat: a tőke változatlan', () => {
    expect(
      okValue(compoundInterest(usd('1000'), d('0.06'), d('12'), d('0'))).amount.toFixed(),
    ).toBe('1000');
    expect(okValue(compoundInterest(usd('1000'), d('0'), d('1'), d('5'))).amount.toFixed()).toBe(
      '1000',
    );
  });
  it('negatív kamat érvényes, negatív tőke nem', () => {
    expect(okValue(compoundInterest(usd('1000'), d('-0.1'), d('1'), d('1'))).amount.toFixed()).toBe(
      '900',
    );
    expectFailure(compoundInterest(usd('-1'), d('0.1'), d('1'), d('1')), 'INVALID_INPUT');
  });
  it('hiányzó és hibás bemenet (m nem egész, m < 1, t < 0, r/m ≤ −1)', () => {
    expectFailure(compoundInterest(usd('1'), null, d('12'), d('1')), 'MISSING_INPUT');
    expectFailure(compoundInterest(usd('1'), d('0.1'), d('1.5'), d('1')), 'INVALID_INPUT');
    expectFailure(compoundInterest(usd('1'), d('0.1'), d('0'), d('1')), 'INVALID_INPUT');
    expectFailure(compoundInterest(usd('1'), d('0.1'), d('12'), d('-1')), 'INVALID_INPUT');
    expectFailure(compoundInterest(usd('1'), d('-12'), d('12'), d('1')), 'INVALID_INPUT');
  });
  it('szélsőséges: napi kamatozás 30 évig', () => {
    expectClose(
      okValue(compoundInterest(usd('1'), d('0.05'), d('365'), d('30'))).amount,
      '4.481228688524515',
    );
  });
});
