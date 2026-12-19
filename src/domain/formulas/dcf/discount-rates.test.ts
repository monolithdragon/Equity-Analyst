import { describe, expect, it } from 'vitest';
import { d, eur, expectClose, expectFailure, okValue, usd, warningCodes } from '../test-helpers';
import { costOfEquityCapm, wacc } from './discount-rates';

describe('X-09 WACC', () => {
  const base = {
    equityValue: usd('2200'),
    debtValue: usd('500'),
    costOfEquity: d('0.09'),
    costOfDebt: d('0.05'),
    taxRate: d('0.2'),
  };
  it('dokumentált: E 2200, D 500, Ke 0.09, Kd 0.05, t 0.2 → 218/2700 = 0.080740740…', () => {
    expectClose(okValue(wacc(base)), '0.0807407407407407');
  });
  it('adósságmentes cég: WACC = Ke; csak adósság: WACC = Kd × (1 − t)', () => {
    expect(okValue(wacc({ ...base, debtValue: usd('0') })).toFixed()).toBe('0.09');
    expect(okValue(wacc({ ...base, equityValue: usd('0') })).toFixed()).toBe('0.04');
  });
  it('D + E = 0 → ZERO_DENOMINATOR; negatív érték, hibás adókulcs vagy ráta → INVALID_INPUT', () => {
    expectFailure(
      wacc({ ...base, equityValue: usd('0'), debtValue: usd('0') }),
      'ZERO_DENOMINATOR',
    );
    expectFailure(wacc({ ...base, debtValue: usd('-1') }), 'INVALID_INPUT');
    expectFailure(wacc({ ...base, taxRate: d('1.2') }), 'INVALID_INPUT');
    expectFailure(wacc({ ...base, costOfDebt: d('-1') }), 'INVALID_INPUT');
  });
  it('hiányzó → MISSING_INPUT; eltérő pénznem → CURRENCY_MISMATCH', () => {
    expectFailure(wacc({ ...base, costOfEquity: null }), 'MISSING_INPUT');
    expectFailure(wacc({ ...base, debtValue: eur('500') }), 'CURRENCY_MISMATCH');
  });
});

describe('X-10 CAPM', () => {
  it('dokumentált: 0.04 + 1.2 × 0.05 = 0.1, feltételezés-jelöléssel', () => {
    const result = costOfEquityCapm(d('0.04'), d('1.2'), d('0.05'));
    expect(okValue(result).toFixed()).toBe('0.1');
    expect(warningCodes(result)).toEqual(['ASSUMPTION_BASED']);
  });
  it('nulla és negatív béta; hibás és hiányzó bemenet', () => {
    expect(okValue(costOfEquityCapm(d('0.04'), d('0'), d('0.05'))).toFixed()).toBe('0.04');
    expect(okValue(costOfEquityCapm(d('0.04'), d('-0.5'), d('0.05'))).toFixed()).toBe('0.015');
    expectFailure(costOfEquityCapm(d('-1'), d('1'), d('0.05')), 'INVALID_INPUT');
    expectFailure(costOfEquityCapm(d('0.04'), null, d('0.05')), 'MISSING_INPUT');
  });
});
