import { describe, expect, it } from 'vitest';
import { d, expectClose, expectFailure, okValue } from '../test-helpers';
import { attributeScenarioDifference, deriveScenarios, runScenarios } from './scenarios';
import { VERIFIED_FCFF } from './test-fixtures';

describe('5.5 Bear / Base / Bull szcenáriók', () => {
  it('alapértelmezett levezetés: növekedés ±50%, r ∓ 1 pont, g ± 0,5 pont', () => {
    const { bear, base, bull } = deriveScenarios(VERIFIED_FCFF);
    expect(base).toBe(VERIFIED_FCFF);
    expect(bear.growthRates.map((rate) => rate?.toFixed())).toEqual(['0.05', '0.05', '0.05']);
    expect(bull.growthRates.map((rate) => rate?.toFixed())).toEqual(['0.15', '0.15', '0.15']);
    expect(bear.discountRate?.toFixed()).toBe('0.11');
    expect(bull.discountRate?.toFixed()).toBe('0.09');
    expect(bear.terminalGrowth?.toFixed()).toBe('0.025');
    expect(bull.terminalGrowth?.toFixed()).toBe('0.035');
  });

  it('negatív növekedési ráta mellett is a Bear a rosszabb (|g|-hez mért változás)', () => {
    const { bear, bull } = deriveScenarios({ ...VERIFIED_FCFF, growthRates: [d('-0.10')] });
    expect(bear.growthRates[0]?.toFixed()).toBe('-0.15');
    expect(bull.growthRates[0]?.toFixed()).toBe('-0.05');
  });

  it('egyedi eltolások és hiányzó értékek megőrzése', () => {
    const custom = deriveScenarios(
      { ...VERIFIED_FCFF, growthRates: [null], discountRate: null, terminalGrowth: null },
      { growthChange: d('0.2'), discountRateShift: d('0.02'), terminalGrowthShift: d('0.01') },
    );
    expect(custom.bear.growthRates).toEqual([null]);
    expect(custom.bear.discountRate).toBeNull();
    expect(custom.bull.terminalGrowth).toBeNull();
  });

  it('futtatás: Bear < Base < Bull belső érték', () => {
    const results = runScenarios(deriveScenarios(VERIFIED_FCFF));
    const bear = okValue(results.bear).intrinsicPerShare;
    const base = okValue(results.base).intrinsicPerShare;
    const bull = okValue(results.bull).intrinsicPerShare;
    expect(bear.lt(base) && base.lt(bull)).toBe(true);
  });

  it('attribúció: tényezőnkénti hatás + kölcsönhatás = teljes különbség', () => {
    const { base, bull } = deriveScenarios(VERIFIED_FCFF);
    const attribution = okValue(attributeScenarioDifference(base, bull));
    expect(attribution.factors.map((item) => item.factor)).toEqual([
      'growthRates',
      'discountRate',
      'terminalGrowth',
    ]);
    const sum = attribution.factors.reduce(
      (total, item) => total.plus(item.delta ?? d('0')),
      d('0'),
    );
    expectClose(sum.plus(attribution.interaction ?? d('0')), attribution.totalDifference.toFixed());
    expect(attribution.factors.every((item) => item.delta !== null && item.delta.gt(0))).toBe(true);
    expect(attribution.interaction?.isZero()).toBe(false);
  });

  it('attribúció: érvénytelen tényező-futtatásnál nincs kölcsönhatás-sor; érvénytelen Base / cél → hiba', () => {
    const target = { ...VERIFIED_FCFF, discountRate: d('0.02'), terminalGrowth: d('0.01') };
    const attribution = okValue(attributeScenarioDifference(VERIFIED_FCFF, target));
    const discount = attribution.factors[1];
    expect(discount.factor).toBe('discountRate');
    expectFailure(discount.intrinsicPerShare, 'DISCOUNT_RATE_NOT_ABOVE_GROWTH');
    expect(discount.delta).toBeNull();
    expect(attribution.interaction).toBeNull();
    expectFailure(
      attributeScenarioDifference({ ...VERIFIED_FCFF, discountRate: null }, VERIFIED_FCFF),
      'MISSING_INPUT',
    );
    expectFailure(
      attributeScenarioDifference(VERIFIED_FCFF, { ...VERIFIED_FCFF, discountRate: d('0.01') }),
      'DISCOUNT_RATE_NOT_ABOVE_GROWTH',
    );
  });
});
