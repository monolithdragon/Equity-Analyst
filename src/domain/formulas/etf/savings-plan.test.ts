import { describe, expect, it } from 'vitest';
import { d, expectClose, expectFailure, huf, okValue, warningCodes } from '../test-helpers';
import { monthlyInvestmentFutureValue, monthlyRateFromAnnual } from './savings-plan';

describe('E-26 Regular Monthly Investment', () => {
  it('dokumentált: PMT 10000, i 0.005, n 120 → végi 1638793.47, eleji 1646987.44; i = 0 → 1200000', () => {
    const end = monthlyInvestmentFutureValue(huf('10000'), d('0.005'), d('120'));
    expect(okValue(end).amount.toDecimalPlaces(2).toFixed(2)).toBe('1638793.47');
    expect(warningCodes(end)).toEqual(['ASSUMPTION_BASED']);
    const begin = monthlyInvestmentFutureValue(huf('10000'), d('0.005'), d('120'), 'begin');
    expect(okValue(begin).amount.toDecimalPlaces(2).toFixed(2)).toBe('1646987.44');
    expect(
      okValue(monthlyInvestmentFutureValue(huf('10000'), d('0'), d('120'))).amount.toFixed(),
    ).toBe('1200000');
  });
  it('havi ráta éves effektív rátából: 12.6825…% → 1%', () => {
    expectClose(okValue(monthlyRateFromAnnual(d('0.126825030131969720661201'))), '0.01');
    expectFailure(monthlyRateFromAnnual(d('-1')), 'INVALID_INPUT');
    expectFailure(monthlyRateFromAnnual(null), 'MISSING_INPUT');
  });
  it('0 hónap → 0; negatív ráta érvényes; hibás hónap / befizetés / ráta; hiányzó', () => {
    expect(
      okValue(monthlyInvestmentFutureValue(huf('10000'), d('0.005'), d('0'))).amount.toFixed(),
    ).toBe('0');
    expect(
      okValue(monthlyInvestmentFutureValue(huf('100'), d('-0.5'), d('2'))).amount.toFixed(),
    ).toBe('150');
    expectFailure(monthlyInvestmentFutureValue(huf('100'), d('0.01'), d('1.5')), 'INVALID_INPUT');
    expectFailure(monthlyInvestmentFutureValue(huf('100'), d('0.01'), d('-1')), 'INVALID_INPUT');
    expectFailure(monthlyInvestmentFutureValue(huf('-100'), d('0.01'), d('12')), 'INVALID_INPUT');
    expectFailure(monthlyInvestmentFutureValue(huf('100'), d('-1'), d('12')), 'INVALID_INPUT');
    expectFailure(monthlyInvestmentFutureValue(null, d('0.01'), d('12')), 'MISSING_INPUT');
  });
});
