import { describe, expect, it } from 'vitest';
import { d, eur, expectFailure, okValue, usd, warningCodes } from '../test-helpers';
import { fcfe, fcff } from './cash-flow-bases';

describe('X-07 FCFF', () => {
  const base = {
    ebit: usd('150'),
    taxRate: d('0.2'),
    depreciationAmortization: usd('60'),
    capex: usd('40'),
    increaseInNetWorkingCapital: usd('20'),
  };
  it('dokumentált: 150 × 0.8 + 60 − 40 − 20 = 120', () => {
    expect(okValue(fcff(base)).amount.toFixed()).toBe('120');
  });
  it('nulla adó, forgótőke-csökkenés, negatív EBIT', () => {
    expect(okValue(fcff({ ...base, taxRate: d('0') })).amount.toFixed()).toBe('150');
    expect(
      okValue(fcff({ ...base, increaseInNetWorkingCapital: usd('-20') })).amount.toFixed(),
    ).toBe('160');
    expect(okValue(fcff({ ...base, ebit: usd('-100') })).amount.toFixed()).toBe('-80');
  });
  it('hiányzó tag → MISSING_INPUT; hibás adókulcs vagy negatív CapEx / D&A → INVALID_INPUT; pénznem', () => {
    expectFailure(fcff({ ...base, depreciationAmortization: null }), 'MISSING_INPUT');
    expectFailure(fcff({ ...base, taxRate: d('1') }), 'INVALID_INPUT');
    expectFailure(fcff({ ...base, taxRate: d('-0.1') }), 'INVALID_INPUT');
    expectFailure(fcff({ ...base, capex: usd('-40') }), 'INVALID_INPUT');
    expectFailure(fcff({ ...base, depreciationAmortization: usd('-1') }), 'INVALID_INPUT');
    expectFailure(fcff({ ...base, capex: eur('40') }), 'CURRENCY_MISMATCH');
  });
});

describe('X-08 FCFE', () => {
  const base = {
    ocf: usd('160'),
    capex: usd('40'),
    debtIssued: usd('0'),
    debtRepayment: usd('50'),
    accountingStandard: 'US_GAAP' as const,
  };
  it('dokumentált: 160 − 40 + (0 − 50) = 70', () => {
    const result = fcfe(base);
    expect(okValue(result).amount.toFixed()).toBe('70');
    expect(warningCodes(result)).toEqual([]);
  });
  it('IFRS-nél figyelmeztetés a kamat besorolása miatt; nettó hitelfelvétel növeli', () => {
    expect(warningCodes(fcfe({ ...base, accountingStandard: 'IFRS' }))).toEqual([
      'IFRS_INTEREST_CLASSIFICATION',
    ]);
    expect(
      okValue(fcfe({ ...base, debtIssued: usd('80'), accountingStandard: null })).amount.toFixed(),
    ).toBe('150');
  });
  it('hiányzó → MISSING_INPUT; negatív nagyság → INVALID_INPUT', () => {
    expectFailure(fcfe({ ...base, ocf: null }), 'MISSING_INPUT');
    expectFailure(fcfe({ ...base, debtIssued: usd('-1') }), 'INVALID_INPUT');
  });
});
