import { describe, expect, it } from 'vitest';
import { d, eur, expectClose, expectFailure, okValue, usd, warningCodes } from '../test-helpers';
import { allocationBy, portfolioConcentration, weights } from './allocation';

describe('E-12 Portfolio Weight', () => {
  it('dokumentált: 6000 / 15000 = 0.4', () => {
    expect(okValue(weights([usd('6000'), usd('9000')])).map((value) => value.toFixed())).toEqual([
      '0.4',
      '0.6',
    ]);
  });
  it('nulla érték megengedett; nulla összérték → ZERO_DENOMINATOR; negatív → INVALID_INPUT', () => {
    expect(okValue(weights([usd('0'), usd('10')]))[0].toFixed()).toBe('0');
    expectFailure(weights([usd('0'), usd('0')]), 'ZERO_DENOMINATOR');
    expectFailure(weights([usd('-1'), usd('10')]), 'INVALID_INPUT');
  });
  it('hiányzó, üres, eltérő pénznem (átváltás P-14 szerint kell)', () => {
    expectFailure(weights([usd('1'), null]), 'MISSING_INPUT');
    expectFailure(weights([]), 'MISSING_INPUT');
    expectFailure(weights([usd('1'), eur('1')]), 'CURRENCY_MISMATCH');
  });
  it('kerekítés: a súlyok összege pontosan 1 marad harmadoknál is (34 jegyen belül)', () => {
    const result = okValue(weights([usd('1'), usd('1'), usd('1')]));
    expectClose(
      result.reduce((sum, value) => sum.plus(value), d('0')),
      '1',
    );
  });
});

describe('P-08 Allocation', () => {
  it('dokumentált: részvény 6000, ETF 14000 → 0.3 / 0.7, csökkenő sorrendben', () => {
    const result = okValue(
      allocationBy([
        { bucket: 'stock', value: usd('6000') },
        { bucket: 'etf', value: usd('10000') },
        { bucket: 'etf', value: usd('4000') },
      ]),
    );
    expect(
      result.map((item) => [item.bucket, item.value.amount.toFixed(), item.weight.toFixed()]),
    ).toEqual([
      ['etf', '14000', '0.7'],
      ['stock', '6000', '0.3'],
    ]);
  });
  it('hiányzó érték nem 0 → MISSING_INPUT', () => {
    expectFailure(allocationBy([{ bucket: 'stock', value: null }]), 'MISSING_INPUT');
  });
});

describe('P-09 Portfolio Concentration', () => {
  it('dokumentált: [0.5, 0.3, 0.2] → Top 10 = 1, N_eff = 2.631578947…', () => {
    const result = okValue(portfolioConcentration([d('0.5'), d('0.3'), d('0.2')]));
    expect(result.top10.toFixed()).toBe('1');
    expectClose(result.effectiveCount, '2.63157894736842');
    expect(result.positionCount).toBe(3);
  });
  it('hibák továbbadódnak (üres, csupa nulla); 100% fölötti összeg figyelmeztetés', () => {
    expectFailure(portfolioConcentration([]), 'MISSING_INPUT');
    expectFailure(portfolioConcentration([d('0')]), 'ZERO_DENOMINATOR');
    expect(warningCodes(portfolioConcentration([d('0.8'), d('0.8')]))).toEqual([
      'WEIGHTS_SUM_ABOVE_ONE',
    ]);
  });
});
