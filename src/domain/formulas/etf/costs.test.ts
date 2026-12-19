import { describe, expect, it } from 'vitest';
import { d, expectFailure, okValue, usd, warningCodes } from '../test-helpers';
import { longTermTerImpact, netReturnAfterTer, terCost } from './costs';

describe('E-06…E-08 TER', () => {
  it('dokumentált E-06: 10000 × 0.0020 = 20', () => {
    expect(okValue(terCost(usd('10000'), d('0.0020'))).amount.toFixed()).toBe('20');
    expect(okValue(terCost(usd('10000'), d('0'))).amount.toFixed()).toBe('0');
  });
  it('E-06: hibás TER, negatív összeg, hiányzó', () => {
    expectFailure(terCost(usd('10000'), d('-0.001')), 'INVALID_INPUT');
    expectFailure(terCost(usd('10000'), d('1')), 'INVALID_INPUT');
    expectFailure(terCost(usd('-1'), d('0.002')), 'INVALID_INPUT');
    expectFailure(terCost(null, d('0.002')), 'MISSING_INPUT');
  });
  it('dokumentált E-07: 1.08 × 0.998 − 1 = 0.07784, figyelmeztetéssel (ne vonjuk le kétszer)', () => {
    const result = netReturnAfterTer(d('0.08'), d('0.002'));
    expect(okValue(result).toFixed()).toBe('0.07784');
    expect(warningCodes(result)).toEqual(['TER_ALREADY_IN_ETF_RETURN']);
  });
  it('E-07: negatív bruttó hozam; hibás és hiányzó', () => {
    expect(okValue(netReturnAfterTer(d('-0.1'), d('0.01'))).toFixed()).toBe('-0.109');
    expectFailure(netReturnAfterTer(d('-1.1'), d('0.01')), 'INVALID_INPUT');
    expectFailure(netReturnAfterTer(d('0.1'), d('2')), 'INVALID_INPUT');
    expectFailure(netReturnAfterTer(null, d('0.01')), 'MISSING_INPUT');
  });
  it('dokumentált E-08: bruttó 46609.57, nettó 44780.19, hatás 1829.38 (2 tizedesre)', () => {
    const result = okValue(longTermTerImpact(usd('10000'), d('0.08'), d('0.002'), d('20')));
    expect(result.grossValue.amount.toDecimalPlaces(2).toFixed(2)).toBe('46609.57');
    expect(result.netValue.amount.toDecimalPlaces(2).toFixed(2)).toBe('44780.19');
    expect(result.impact.amount.toDecimalPlaces(2).toFixed(2)).toBe('1829.38');
  });
  it('E-08: nulla TER → nulla hatás; hibás és hiányzó', () => {
    expect(
      okValue(longTermTerImpact(usd('10000'), d('0.08'), d('0'), d('20'))).impact.amount.toFixed(),
    ).toBe('0');
    expectFailure(longTermTerImpact(usd('10000'), d('-1'), d('0.002'), d('20')), 'INVALID_INPUT');
    expectFailure(longTermTerImpact(usd('10000'), d('0.08'), d('0.002'), d('-1')), 'INVALID_INPUT');
    expectFailure(longTermTerImpact(usd('-1'), d('0.08'), d('0.002'), d('1')), 'INVALID_INPUT');
    expectFailure(longTermTerImpact(usd('10000'), d('0.08'), d('5'), d('1')), 'INVALID_INPUT');
    expectFailure(longTermTerImpact(usd('10000'), null, d('0.002'), d('1')), 'MISSING_INPUT');
  });
});
