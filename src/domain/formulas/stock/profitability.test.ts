import { describe, expect, it } from 'vitest';
import { d, eur, expectClose, expectFailure, okValue, usd, warningCodes } from '../test-helpers';
import {
  eps,
  grossMargin,
  grossProfit,
  netIncome,
  netMargin,
  operatingIncome,
  operatingMargin,
  returnOnAssets,
  returnOnEquity,
} from './profitability';

describe('S-02 Gross Profit', () => {
  it('dokumentált: 1000 − 600 = 400; 500 − 600 = −100 figyelmeztetéssel', () => {
    const result = grossProfit(usd('1000'), usd('600'));
    expect(okValue(result).amount.toFixed()).toBe('400');
    expect(warningCodes(result)).toEqual([]);
    const negative = grossProfit(usd('500'), usd('600'));
    expect(okValue(negative).amount.toFixed()).toBe('-100');
    expect(warningCodes(negative)).toEqual(['NEGATIVE_GROSS_PROFIT']);
  });
  it('a közölt érték az elsődleges; > 0,5% eltérés → REPORTED_VALUE_DIFFERS', () => {
    const close = grossProfit(usd('1000'), usd('600'), usd('401'));
    expect(okValue(close).amount.toFixed()).toBe('401');
    expect(warningCodes(close)).toEqual([]);
    const far = grossProfit(usd('1000'), usd('600'), usd('410'));
    expect(okValue(far).amount.toFixed()).toBe('410');
    expect(warningCodes(far)).toEqual(['REPORTED_VALUE_DIFFERS']);
  });
  it('hiányzó részadat mellett a közölt érték használható; mindkettő nélkül MISSING_INPUT', () => {
    expect(okValue(grossProfit(null, null, usd('400'))).amount.toFixed()).toBe('400');
    expect(okValue(grossProfit(null, usd('600'), usd('-5'))).amount.toFixed()).toBe('-5');
    expectFailure(grossProfit(null, usd('600')), 'MISSING_INPUT');
  });
  it('eltérő pénznem → CURRENCY_MISMATCH', () => {
    expect(grossProfit(usd('1000'), eur('600'))).toMatchObject({
      ok: false,
      reason: 'CURRENCY_MISMATCH',
      context: 'USD/EUR',
    });
    expectFailure(grossProfit(null, usd('600'), eur('1')), 'CURRENCY_MISMATCH');
  });
  it('közölt 0 és számolt 0 nem eltérés; közölt 0 és számolt ≠ 0 eltérés', () => {
    expect(warningCodes(grossProfit(usd('600'), usd('600'), usd('0')))).toEqual([]);
    expect(warningCodes(grossProfit(usd('700'), usd('600'), usd('0')))).toEqual([
      'REPORTED_VALUE_DIFFERS',
    ]);
  });
});

describe('S-04 Operating Income és S-06 Net Income', () => {
  it('dokumentált S-04: 400 − 250 = 150', () => {
    expect(okValue(operatingIncome(usd('400'), usd('250'))).amount.toFixed()).toBe('150');
    expect(okValue(operatingIncome(usd('100'), usd('250'))).amount.toFixed()).toBe('-150');
    expectFailure(operatingIncome(usd('100'), null), 'MISSING_INPUT');
  });
  it('dokumentált S-06: 150 + 5 − 15 − 30 = 110', () => {
    const components = {
      operatingIncome: usd('150'),
      nonOperatingIncome: usd('5'),
      interestExpense: usd('15'),
      incomeTax: usd('30'),
    };
    expect(okValue(netIncome(components)).amount.toFixed()).toBe('110');
    expect(okValue(netIncome(components, usd('108'))).amount.toFixed()).toBe('108');
  });
  it('S-06: a hiányzó tag nem 0 → MISSING_INPUT', () => {
    expectFailure(
      netIncome({
        operatingIncome: usd('150'),
        nonOperatingIncome: null,
        interestExpense: usd('15'),
        incomeTax: usd('30'),
      }),
      'MISSING_INPUT',
    );
  });
});

describe('S-03 / S-05 / S-07 árrések', () => {
  it('dokumentált: 400/1000 = 0.4; 150/1000 = 0.15; 110/1000 = 0.11', () => {
    expect(okValue(grossMargin(usd('400'), usd('1000'))).toFixed()).toBe('0.4');
    expect(okValue(operatingMargin(usd('150'), usd('1000'))).toFixed()).toBe('0.15');
    expect(okValue(netMargin(usd('110'), usd('1000'))).toFixed()).toBe('0.11');
  });
  it('revenue = 0 → ZERO_DENOMINATOR; revenue < 0 → NOT_MEANINGFUL', () => {
    expectFailure(grossMargin(usd('1'), usd('0')), 'ZERO_DENOMINATOR');
    expectFailure(operatingMargin(usd('1'), usd('-10')), 'NOT_MEANINGFUL');
  });
  it('negatív számláló negatív árrést ad; hiányzó → MISSING_INPUT; eltérő pénznem', () => {
    expect(okValue(netMargin(usd('-50'), usd('1000'))).toFixed()).toBe('-0.05');
    expectFailure(netMargin(null, usd('1000')), 'MISSING_INPUT');
    expectFailure(netMargin(eur('1'), usd('1000')), 'CURRENCY_MISMATCH');
  });
  it('kerekítés: végtelen tizedes tört 34 jegyig', () => {
    expect(okValue(grossMargin(usd('1'), usd('3'))).toFixed()).toBe(
      '0.3333333333333333333333333333333333',
    );
  });
});

describe('S-08 EPS', () => {
  const base = {
    netIncome: usd('110'),
    preferredDividends: usd('0'),
    weightedSharesBasic: d('50'),
    weightedSharesDiluted: d('55'),
  };
  it('dokumentált: Basic 110/50 = 2.2; Diluted 110/55 = 2', () => {
    expect(okValue(eps(base, 'basic')).amount.toFixed()).toBe('2.2');
    const diluted = eps(base);
    expect(okValue(diluted).amount.toFixed()).toBe('2');
    expect(diluted).toMatchObject({ unit: { kind: 'money_per_share', currency: 'USD' } });
    expect(warningCodes(diluted)).toEqual([]);
  });
  it('elsőbbségi osztalék levonása; ismeretlen → 0 figyelmeztetéssel', () => {
    expect(okValue(eps({ ...base, preferredDividends: usd('10') }, 'basic')).amount.toFixed()).toBe(
      '2',
    );
    expect(warningCodes(eps({ ...base, preferredDividends: null }))).toEqual([
      'PREFERRED_DIVIDENDS_ASSUMED_ZERO',
    ]);
    expectFailure(eps({ ...base, preferredDividends: usd('-1') }), 'INVALID_INPUT');
  });
  it('hígított < alap → figyelmeztetés; negatív nettó eredmény → negatív EPS', () => {
    expect(warningCodes(eps({ ...base, weightedSharesDiluted: d('40') }))).toEqual([
      'DILUTED_SHARES_BELOW_BASIC',
    ]);
    expect(okValue(eps({ ...base, netIncome: usd('-110') }, 'basic')).amount.toFixed()).toBe(
      '-2.2',
    );
  });
  it('részvényszám 0 → ZERO_DENOMINATOR; negatív → INVALID_INPUT; hiányzó → MISSING_INPUT', () => {
    expectFailure(eps({ ...base, weightedSharesBasic: d('0') }, 'basic'), 'ZERO_DENOMINATOR');
    expectFailure(eps({ ...base, weightedSharesDiluted: d('-5') }), 'INVALID_INPUT');
    expectFailure(eps({ ...base, weightedSharesDiluted: null }), 'MISSING_INPUT');
    expectFailure(eps({ ...base, netIncome: null }), 'MISSING_INPUT');
  });
});

describe('X-01 ROE és X-02 ROA', () => {
  it('dokumentált: 110 / 800 = 0.1375 (záró tőkével, figyelmeztetéssel); 110 / 2000 = 0.055', () => {
    const roe = returnOnEquity(usd('110'), usd('800'));
    expect(okValue(roe).toFixed()).toBe('0.1375');
    expect(warningCodes(roe)).toEqual(['ENDING_VALUE_USED']);
    expect(okValue(returnOnAssets(usd('110'), usd('2000'))).toFixed()).toBe('0.055');
  });
  it('nyitó és záró érték átlaga figyelmeztetés nélkül', () => {
    const roe = returnOnEquity(usd('110'), usd('800'), usd('300'));
    expect(okValue(roe).toFixed()).toBe('0.2');
    expect(warningCodes(roe)).toEqual([]);
  });
  it('ROE: equity ≤ 0 → NOT_MEANINGFUL; ROA: assets ≤ 0 → INVALID_INPUT', () => {
    expectFailure(returnOnEquity(usd('110'), usd('0')), 'NOT_MEANINGFUL');
    expectFailure(returnOnEquity(usd('110'), usd('-800')), 'NOT_MEANINGFUL');
    expectFailure(returnOnAssets(usd('110'), usd('0')), 'INVALID_INPUT');
  });
  it('hiányzó → MISSING_INPUT; eltérő pénznem → CURRENCY_MISMATCH; negatív nettó eredmény érvényes', () => {
    expectFailure(returnOnEquity(null, usd('800')), 'MISSING_INPUT');
    expectFailure(returnOnAssets(usd('1'), usd('100'), eur('100')), 'CURRENCY_MISMATCH');
    expectClose(okValue(returnOnEquity(usd('-80'), usd('800'))), '-0.1');
  });
});
