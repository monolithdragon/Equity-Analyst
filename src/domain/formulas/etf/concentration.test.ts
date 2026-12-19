import { describe, expect, it } from 'vitest';
import { d, expectClose, expectFailure, huf, okValue, usd, warningCodes } from '../test-helpers';
import {
  diversification,
  groupWeights,
  holdingWeight,
  lookThroughExposure,
  portfolioImpactOfDrawdown,
  topNConcentration,
  topNImpact,
} from './concentration';

const list = (...values: string[]) => values.map(d);
/** Az E-15 dokumentált súlylistája (11 holding). */
const E15_WEIGHTS = list(
  '0.07',
  '0.06',
  '0.05',
  '0.04',
  '0.04',
  '0.03',
  '0.03',
  '0.02',
  '0.02',
  '0.02',
  '0.01',
);

describe('E-14…E-20 koncentráció', () => {
  it('dokumentált E-14: 7 000 000 / 100 000 000 = 0.07', () => {
    expect(okValue(holdingWeight(usd('7000000'), usd('100000000'))).toFixed()).toBe('0.07');
    expectFailure(holdingWeight(usd('1'), usd('0')), 'ZERO_DENOMINATOR');
    expectFailure(holdingWeight(usd('-1'), usd('100')), 'INVALID_INPUT');
    expectFailure(holdingWeight(null, usd('100')), 'MISSING_INPUT');
  });
  it('dokumentált E-15: a 10 legnagyobb súly összege 0.38', () => {
    expect(okValue(topNConcentration(E15_WEIGHTS)).toFixed()).toBe('0.38');
    expect(okValue(topNConcentration([...E15_WEIGHTS].reverse())).toFixed()).toBe('0.38');
  });
  it('E-15: nincs holdings-adat → MISSING_INPUT; negatív súly, hibás N; 100% fölötti összeg figyelmeztetés', () => {
    expectFailure(topNConcentration([]), 'MISSING_INPUT');
    expectFailure(topNConcentration([d('0.1'), null]), 'MISSING_INPUT');
    expectFailure(topNConcentration(list('0.5', '-0.1')), 'INVALID_INPUT');
    expectFailure(topNConcentration(list('0.5'), 0), 'INVALID_INPUT');
    expectFailure(topNConcentration(list('0.5'), 1.5), 'INVALID_INPUT');
    expect(warningCodes(topNConcentration(list('0.7', '0.6')))).toEqual(['WEIGHTS_SUM_ABOVE_ONE']);
  });
  it('dokumentált E-16: 0.5 × 0.07 = 0.035; 1 000 000 Ft-nál 35 000 Ft; r = −0.20 → −0.007', () => {
    const result = okValue(lookThroughExposure(d('0.5'), d('0.07'), d('-0.20'), huf('1000000')));
    expect(result.exposure.toFixed()).toBe('0.035');
    expect(result.exposureAmount?.amount.toFixed()).toBe('35000');
    expect(result.returnImpact?.toFixed()).toBe('-0.007');
    const bare = okValue(lookThroughExposure(d('0.5'), d('0.07')));
    expect(bare.returnImpact).toBeNull();
    expect(bare.exposureAmount).toBeNull();
  });
  it('E-16: súly [0, 1]-en kívül vagy −100% alatti hozam → INVALID_INPUT; hiányzó', () => {
    expectFailure(lookThroughExposure(d('1.5'), d('0.07')), 'INVALID_INPUT');
    expectFailure(lookThroughExposure(d('0.5'), d('-0.07')), 'INVALID_INPUT');
    expectFailure(lookThroughExposure(d('0.5'), d('0.07'), d('-2')), 'INVALID_INPUT');
    expectFailure(lookThroughExposure(null, d('0.07')), 'MISSING_INPUT');
  });
  it('dokumentált E-17: az E-15 súlyai, mindegyik r = −0.10 → −0.038', () => {
    const holdings = E15_WEIGHTS.map((weight) => ({ weight, return: d('-0.10') }));
    const result = okValue(topNImpact(holdings, 10, d('0.5')));
    expect(result.etfLevel.toFixed()).toBe('-0.038');
    expect(result.portfolioLevel?.toFixed()).toBe('-0.019');
    expect(okValue(topNImpact(holdings)).portfolioLevel).toBeNull();
  });
  it('E-17: hiányzó hozam, hibás N és ETF-súly', () => {
    expectFailure(topNImpact([{ weight: d('0.1'), return: null }]), 'MISSING_INPUT');
    expectFailure(topNImpact([{ weight: d('0.1'), return: d('0.1') }], 0), 'INVALID_INPUT');
    expectFailure(
      topNImpact([{ weight: d('0.1'), return: d('0.1') }], 10, d('2')),
      'INVALID_INPUT',
    );
    expectFailure(topNImpact([]), 'MISSING_INPUT');
  });
  it('dokumentált E-18: [0.5, 0.3, 0.2] → n = 3, N_eff = 1 / 0.38 = 2.6315789…', () => {
    const result = okValue(diversification(list('0.5', '0.3', '0.2')));
    expect(result.holdingCount).toBe(3);
    expectClose(result.effectiveCount, '2.63157894736842');
  });
  it('E-18: csupa nulla súly → ZERO_DENOMINATOR; egyetlen holding → 1', () => {
    expectFailure(diversification(list('0', '0')), 'ZERO_DENOMINATOR');
    expect(okValue(diversification(list('1'))).effectiveCount.toFixed()).toBe('1');
  });
  it('dokumentált E-19 / E-20: technológia 0.18; USA 0.17; csökkenő sorrend, ismeretlen besorolás külön', () => {
    const holdings = [
      { weight: d('0.07'), sector: 'Technology', country: 'US' },
      { weight: d('0.06'), sector: 'Technology', country: 'US' },
      { weight: d('0.05'), sector: 'Technology', country: 'TW' },
      { weight: d('0.04'), sector: 'Health Care', country: 'US' },
      { weight: d('0.03'), sector: null, country: null },
    ];
    const sectors = okValue(
      groupWeights(
        'E-19',
        holdings.map((h) => ({ weight: h.weight, group: h.sector })),
      ),
    );
    expect(sectors.map((item) => [item.group, item.weight.toFixed()])).toEqual([
      ['Technology', '0.18'],
      ['Health Care', '0.04'],
      [null, '0.03'],
    ]);
    const countries = okValue(
      groupWeights(
        'E-20',
        holdings.map((h) => ({ weight: h.weight, group: h.country })),
      ),
    );
    expect(countries[0]).toMatchObject({ group: 'US' });
    expect(countries[0].weight.toFixed()).toBe('0.17');
    expectFailure(groupWeights('E-19', []), 'MISSING_INPUT');
  });
});

describe('E-27 Portfolio Impact of ETF Drawdown', () => {
  it('dokumentált: 0.40 × (−0.30) = −0.12; 1 000 000 Ft-nál −120 000 Ft', () => {
    const result = okValue(portfolioImpactOfDrawdown(d('0.40'), d('-0.30'), huf('1000000')));
    expect(result.ratio.toFixed()).toBe('-0.12');
    expect(result.amount?.amount.toFixed()).toBe('-120000');
    expect(okValue(portfolioImpactOfDrawdown(d('0.4'), d('0'))).amount).toBeNull();
  });
  it('hibás súly vagy visszaesés; hiányzó', () => {
    expectFailure(portfolioImpactOfDrawdown(d('1.2'), d('-0.3')), 'INVALID_INPUT');
    expectFailure(portfolioImpactOfDrawdown(d('0.4'), d('0.1')), 'INVALID_INPUT');
    expectFailure(portfolioImpactOfDrawdown(d('0.4'), d('-1.1')), 'INVALID_INPUT');
    expectFailure(portfolioImpactOfDrawdown(null, d('-0.3')), 'MISSING_INPUT');
  });
});
