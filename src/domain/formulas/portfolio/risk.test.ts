import { describe, expect, it } from 'vitest';
import { d, expectClose, expectFailure, okValue } from '../test-helpers';
import { portfolioMaxDrawdown, portfolioVolatility, twrIndexSeries } from './risk';

describe('P-12 Portfolio Drawdown és P-13 Portfolio Volatility', () => {
  it('TWR-indexsor az alperiódus-hozamokból', () => {
    expect(
      twrIndexSeries([d('0.1'), d('-0.1'), d('0.2222222222')]).map((value) =>
        value.toDecimalPlaces(6).toFixed(),
      ),
    ).toEqual(['1', '1.1', '0.99', '1.21']);
  });
  it('dokumentált P-12: TWR-index [1.00, 1.10, 0.99, 1.21] → MDD = −0.1', () => {
    const result = portfolioMaxDrawdown([d('1.00'), d('1.10'), d('0.99'), d('1.21')]);
    expect(okValue(result).toFixed()).toBe('-0.1');
    expect(result.formulaId).toBe('P-12');
  });
  it('a befizetés nem fedi el a visszaesést: a TWR-indexen számolunk', () => {
    // Nyers érték: 10000 → 9000 (−10%), majd +5000 befizetés → 14000: a nyers sor új csúcsot mutatna.
    const index = twrIndexSeries([d('-0.1'), d('0')]);
    expect(okValue(portfolioMaxDrawdown(index)).toFixed()).toBe('-0.1');
  });
  it('P-13: évesített volatilitás a TWR-alperiódusokra; hibák', () => {
    expectClose(
      okValue(portfolioVolatility([d('0.02'), d('-0.01'), d('0.03'), d('0.00')], d('12'))),
      '0.0632455532033676',
    );
    expectFailure(portfolioVolatility([d('0.02')], d('12')), 'INVALID_INPUT');
    expectFailure(portfolioMaxDrawdown([d('1')]), 'INVALID_INPUT');
  });
});
