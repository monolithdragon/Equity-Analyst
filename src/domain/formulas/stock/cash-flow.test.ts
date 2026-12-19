import { describe, expect, it } from 'vitest';
import { eur, expectClose, expectFailure, okValue, usd, warningCodes } from '../test-helpers';
import {
  capex,
  fcfAfterDividend,
  fcfAfterDividendAndDebt,
  fcfConversion,
  fcfMargin,
  operatingCashFlow,
  simplifiedFcf,
} from './cash-flow';

describe('S-22 Operating Cash Flow', () => {
  const components = {
    netIncome: usd('110'),
    depreciationAmortization: usd('60'),
    otherNonCash: usd('10'),
    increaseInWorkingCapital: usd('20'),
  };
  it('dokumentált: 110 + 60 + 10 − 20 = 160', () => {
    expect(okValue(operatingCashFlow(components)).amount.toFixed()).toBe('160');
  });
  it('a közölt érték az elsődleges; hiányzó tag → MISSING_INPUT', () => {
    expect(okValue(operatingCashFlow(components, usd('161'))).amount.toFixed()).toBe('161');
    expectFailure(operatingCashFlow({ ...components, otherNonCash: null }), 'MISSING_INPUT');
  });
  it('negatív OCF érvényes', () => {
    expect(
      okValue(operatingCashFlow({ ...components, netIncome: usd('-300') })).amount.toFixed(),
    ).toBe('-250');
  });
});

describe('S-23 CapEx', () => {
  it('dokumentált: közölt −40 → 40 (pozitív nagyság)', () => {
    expect(okValue(capex(usd('-40'))).amount.toFixed()).toBe('40');
    expect(okValue(capex(usd('40'))).amount.toFixed()).toBe('40');
  });
  it('immateriális javak opcionális bevonása; bekapcsolva kötelező', () => {
    expect(
      okValue(capex(usd('-40'), usd('-10'), { includeIntangibles: true })).amount.toFixed(),
    ).toBe('50');
    expect(okValue(capex(usd('-40'), usd('-10'))).amount.toFixed()).toBe('40');
    expectFailure(capex(usd('-40'), null, { includeIntangibles: true }), 'MISSING_INPUT');
  });
  it('nulla, hiányzó, eltérő pénznem', () => {
    expect(okValue(capex(usd('0'))).amount.toFixed()).toBe('0');
    expectFailure(capex(null), 'MISSING_INPUT');
    expectFailure(capex(usd('-40'), eur('-1'), { includeIntangibles: true }), 'CURRENCY_MISMATCH');
  });
});

describe('S-24…S-28 FCF-mutatók', () => {
  it('dokumentált: FCF 160 − 40 = 120; árrés 0.12; konverzió 1.0909…; osztalék után 90; adósság után 40', () => {
    expect(okValue(simplifiedFcf(usd('160'), usd('40'))).amount.toFixed()).toBe('120');
    expect(okValue(fcfMargin(usd('120'), usd('1000'))).toFixed()).toBe('0.12');
    expectClose(okValue(fcfConversion(usd('120'), usd('110'))), '1.09090909090909');
    expect(okValue(fcfAfterDividend(usd('120'), usd('30'))).amount.toFixed()).toBe('90');
    const afterDebt = fcfAfterDividendAndDebt(usd('120'), usd('30'), usd('50'));
    expect(okValue(afterDebt).amount.toFixed()).toBe('40');
    expect(warningCodes(afterDebt)).toEqual(['GROSS_DEBT_REPAYMENT']);
  });
  it('negatív FCF érvényes; negatív CapEx / osztalék / törlesztés → INVALID_INPUT', () => {
    expect(okValue(simplifiedFcf(usd('10'), usd('40'))).amount.toFixed()).toBe('-30');
    expectFailure(simplifiedFcf(usd('160'), usd('-40')), 'INVALID_INPUT');
    expectFailure(fcfAfterDividend(usd('120'), usd('-30')), 'INVALID_INPUT');
    expectFailure(fcfAfterDividendAndDebt(usd('120'), usd('30'), usd('-50')), 'INVALID_INPUT');
  });
  it('nevezők: árbevétel 0 → ZERO_DENOMINATOR, negatív → NOT_MEANINGFUL; nettó eredmény ≤ 0 → NOT_MEANINGFUL', () => {
    expectFailure(fcfMargin(usd('120'), usd('0')), 'ZERO_DENOMINATOR');
    expectFailure(fcfMargin(usd('120'), usd('-1')), 'NOT_MEANINGFUL');
    expectFailure(fcfConversion(usd('120'), usd('0')), 'NOT_MEANINGFUL');
    expectFailure(fcfConversion(usd('120'), usd('-110')), 'NOT_MEANINGFUL');
  });
  it('hiányzó adat → MISSING_INPUT; eltérő pénznem → CURRENCY_MISMATCH', () => {
    expectFailure(simplifiedFcf(null, usd('40')), 'MISSING_INPUT');
    expectFailure(fcfAfterDividend(usd('120'), null), 'MISSING_INPUT');
    expectFailure(fcfAfterDividendAndDebt(usd('120'), usd('30'), null), 'MISSING_INPUT');
    expectFailure(simplifiedFcf(usd('160'), eur('40')), 'CURRENCY_MISMATCH');
  });
});
