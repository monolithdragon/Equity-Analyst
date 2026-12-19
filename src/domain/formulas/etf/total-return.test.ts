import { describe, expect, it } from 'vitest';
import { d, eur, expectClose, expectFailure, okValue, usd } from '../test-helpers';
import {
  accumulatingTotalReturn,
  distributingTotalReturn,
  dividendReturn,
  lossFromPeak,
  recoveryRequired,
  totalReturnReinvested,
} from './total-return';

const list = (...values: string[]) => values.map(d);

describe('E-03 ETF Loss és E-05 Recovery Required', () => {
  it('dokumentált E-03: 10000 → 7500 → 2500 és −0.25', () => {
    const result = okValue(lossFromPeak(usd('10000'), usd('7500')));
    expect(result.lossAmount.amount.toFixed()).toBe('2500');
    expect(result.lossPct.toFixed()).toBe('-0.25');
  });
  it('E-03: nyereségnél a veszteség negatív; 0 kezdőérték, negatív érték, hiányzó, pénznem', () => {
    expect(okValue(lossFromPeak(usd('100'), usd('120'))).lossAmount.amount.toFixed()).toBe('-20');
    expectFailure(lossFromPeak(usd('0'), usd('1')), 'INVALID_INPUT');
    expectFailure(lossFromPeak(usd('100'), usd('-1')), 'INVALID_INPUT');
    expectFailure(lossFromPeak(null, usd('1')), 'MISSING_INPUT');
    expectFailure(lossFromPeak(usd('100'), eur('1')), 'CURRENCY_MISMATCH');
  });
  it('dokumentált E-05: −0.25 → 0.3333…; −0.5 → 1', () => {
    expectClose(okValue(recoveryRequired(d('-0.25'))), '0.333333333333333');
    expect(okValue(recoveryRequired(d('-0.5'))).toFixed()).toBe('1');
    expect(okValue(recoveryRequired(d('0'))).toFixed()).toBe('0');
  });
  it('E-05: −1 → NOT_MEANINGFUL; tartományon kívül → INVALID_INPUT; hiányzó; szélsőséges', () => {
    expectFailure(recoveryRequired(d('-1')), 'NOT_MEANINGFUL');
    expectFailure(recoveryRequired(d('0.1')), 'INVALID_INPUT');
    expectFailure(recoveryRequired(d('-1.5')), 'INVALID_INPUT');
    expectFailure(recoveryRequired(null), 'MISSING_INPUT');
    expect(okValue(recoveryRequired(d('-0.99'))).toFixed()).toBe('99');
  });
});

describe('E-23…E-25, X-13 teljes hozam és osztalék', () => {
  it('dokumentált E-23: 115 / 100 − 1 = 0.15; E-24: (110 + 3) / 100 − 1 = 0.13', () => {
    expect(okValue(accumulatingTotalReturn(d('100'), d('115'))).toFixed()).toBe('0.15');
    expect(okValue(distributingTotalReturn(d('100'), d('110'), list('1', '2'))).toFixed()).toBe(
      '0.13',
    );
    expect(okValue(distributingTotalReturn(d('100'), d('110'), [])).toFixed()).toBe('0.1');
  });
  it('E-23 / E-24: nem pozitív kezdőár, negatív osztalék, hiányzó adat', () => {
    expectFailure(accumulatingTotalReturn(d('0'), d('115')), 'INVALID_INPUT');
    expectFailure(accumulatingTotalReturn(d('100'), d('-1')), 'INVALID_INPUT');
    expectFailure(accumulatingTotalReturn(null, d('115')), 'MISSING_INPUT');
    expectFailure(distributingTotalReturn(d('100'), d('110'), list('-1')), 'INVALID_INPUT');
    expectFailure(distributingTotalReturn(d('100'), d('110'), [null]), 'MISSING_INPUT');
  });
  it('dokumentált E-25: (106/100) × (112/104) − 1 = 0.141538461538…', () => {
    const result = totalReturnReinvested([
      { price: d('100'), distribution: null },
      { price: d('104'), distribution: d('2') },
      { price: d('110'), distribution: d('2') },
    ]);
    expectClose(okValue(result), '0.141538461538462');
  });
  it('E-25: < 2 pont, nem pozitív ár, negatív osztalék, hiányzó osztalék (nem 0)', () => {
    expectFailure(
      totalReturnReinvested([{ price: d('100'), distribution: null }]),
      'INVALID_INPUT',
    );
    expectFailure(
      totalReturnReinvested([
        { price: d('100'), distribution: null },
        { price: d('0'), distribution: d('0') },
      ]),
      'INVALID_INPUT',
    );
    expectFailure(
      totalReturnReinvested([
        { price: d('100'), distribution: null },
        { price: d('90'), distribution: d('-1') },
      ]),
      'INVALID_INPUT',
    );
    expectFailure(
      totalReturnReinvested([
        { price: d('100'), distribution: null },
        { price: d('90'), distribution: null },
      ]),
      'MISSING_INPUT',
    );
  });
  it('dokumentált X-13: 3 / 100 = 0.03', () => {
    expect(okValue(dividendReturn(d('100'), list('1', '2'))).toFixed()).toBe('0.03');
    expect(okValue(dividendReturn(d('100'), [])).toFixed()).toBe('0');
    expectFailure(dividendReturn(d('0'), list('1')), 'INVALID_INPUT');
    expectFailure(dividendReturn(d('100'), list('-1')), 'INVALID_INPUT');
    expectFailure(dividendReturn(null, list('1')), 'MISSING_INPUT');
  });
});
