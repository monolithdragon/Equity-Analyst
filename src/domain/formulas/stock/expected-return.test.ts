import { describe, expect, it } from 'vitest';
import { d, expectClose, expectFailure, okValue, warningCodes } from '../test-helpers';
import { expectedReturnDecomposition, peChangeImpact } from './expected-return';

describe('S-48 P/E Change Impact és S-47 Expected Return', () => {
  it('dokumentált S-48: 20/25 − 1 = −0.2; évesítve (n = 5) ≈ −0.0436475002', () => {
    const result = okValue(peChangeImpact(d('25'), d('20'), d('5')));
    expect(result.total.toFixed()).toBe('-0.2');
    expectClose(result.annualized, '-0.043647500209963');
  });
  it('S-48: P/E ≤ 0 → NOT_MEANINGFUL; év ≤ 0 → INVALID_INPUT; hiányzó', () => {
    expectFailure(peChangeImpact(d('0'), d('20'), d('5')), 'NOT_MEANINGFUL');
    expectFailure(peChangeImpact(d('25'), d('-20'), d('5')), 'NOT_MEANINGFUL');
    expectFailure(peChangeImpact(d('25'), d('20'), d('0')), 'INVALID_INPUT');
    expectFailure(peChangeImpact(null, d('20'), d('5')), 'MISSING_INPUT');
  });
  it('dokumentált S-47: dy 0.02, g 0.08, P/E 25 → 20, n 5 → ≈ 0.0528606998, feltételezés-jelöléssel', () => {
    const result = expectedReturnDecomposition({
      dividendYield: d('0.02'),
      epsGrowth: d('0.08'),
      peStart: d('25'),
      peEnd: d('20'),
      years: d('5'),
    });
    const value = okValue(result);
    expectClose(value.expectedReturn, '0.0528606997732399');
    expectClose(value.valuationChange, '-0.043647500209963');
    expect(warningCodes(result)).toEqual(['ASSUMPTION_BASED']);
  });
  it('S-47: változatlan P/E és nulla osztalék → a növekedés maga', () => {
    const value = okValue(
      expectedReturnDecomposition({
        dividendYield: d('0'),
        epsGrowth: d('0.05'),
        peStart: d('20'),
        peEnd: d('20'),
        years: d('3'),
      }),
    );
    expect(value.expectedReturn.toFixed()).toBe('0.05');
  });
  it('S-47: hibás és hiányzó bemenet; a P/E-hiba továbbadódik', () => {
    const base = {
      dividendYield: d('0.02'),
      epsGrowth: d('0.08'),
      peStart: d('25'),
      peEnd: d('20'),
      years: d('5'),
    };
    expectFailure(
      expectedReturnDecomposition({ ...base, dividendYield: d('-0.01') }),
      'INVALID_INPUT',
    );
    expectFailure(expectedReturnDecomposition({ ...base, epsGrowth: d('-1') }), 'INVALID_INPUT');
    expect(expectedReturnDecomposition({ ...base, peEnd: d('0') })).toMatchObject({
      ok: false,
      formulaId: 'S-47',
      reason: 'NOT_MEANINGFUL',
    });
    expectFailure(expectedReturnDecomposition({ ...base, years: null }), 'MISSING_INPUT');
  });
});
