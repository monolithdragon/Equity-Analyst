import { describe, expect, it } from 'vitest';
import { d, eur, expectClose, expectFailure, okValue, usd, warningCodes } from '../test-helpers';
import {
  dividendYield,
  enterpriseValue,
  evToEbitda,
  fcfYield,
  forwardPriceToEarnings,
  marketCap,
  peg,
  priceFromPe,
  priceToBook,
  priceToEarnings,
  priceToFcf,
  priceToSales,
} from './valuation';

describe('S-12 P/E és X-06 Forward P/E', () => {
  it('dokumentált: 44 / 2.2 = 20; forward 44 / 2.42 = 18.1818… becslés-jelöléssel', () => {
    expect(okValue(priceToEarnings(usd('44'), usd('2.2'))).toFixed()).toBe('20');
    const forward = forwardPriceToEarnings(usd('44'), usd('2.42'));
    expectClose(okValue(forward), '18.1818181818182');
    expect(warningCodes(forward)).toEqual(['ESTIMATE_BASED']);
  });
  it('dokumentált: negatív EPS → NOT_MEANINGFUL (soha nem normál P/E); EPS = 0 → ZERO_DENOMINATOR', () => {
    expect(priceToEarnings(usd('44'), usd('-0.5'))).toMatchObject({
      ok: false,
      reason: 'NOT_MEANINGFUL',
      messageHu: 'Nem értelmezhető – negatív EPS.',
    });
    expectFailure(priceToEarnings(usd('44'), usd('0')), 'ZERO_DENOMINATOR');
    expectFailure(forwardPriceToEarnings(usd('44'), usd('0')), 'NOT_MEANINGFUL');
    expectFailure(forwardPriceToEarnings(usd('44'), usd('-1')), 'NOT_MEANINGFUL');
  });
  it('negatív ár → INVALID_INPUT; hiányzó → MISSING_INPUT; eltérő pénznem → CURRENCY_MISMATCH', () => {
    expectFailure(priceToEarnings(usd('-1'), usd('2')), 'INVALID_INPUT');
    expectFailure(priceToEarnings(null, usd('2')), 'MISSING_INPUT');
    expectFailure(priceToEarnings(usd('44'), null), 'MISSING_INPUT');
    expectFailure(priceToEarnings(usd('44'), eur('2')), 'CURRENCY_MISMATCH');
  });
  it('szélsőséges: nagyon kicsi EPS óriási P/E-t ad (de érvényes)', () => {
    expect(okValue(priceToEarnings(usd('100'), usd('0.0001'))).toFixed()).toBe('1000000');
  });
});

describe('S-13 Price from P/E és S-14 PEG', () => {
  it('dokumentált S-13: 18 × 2.2 = 39.6; előrejelzett EPS-nél becslés-jelöléssel', () => {
    expect(okValue(priceFromPe(d('18'), usd('2.2'), 'actual')).amount.toFixed()).toBe('39.6');
    expect(warningCodes(priceFromPe(d('18'), usd('2.2'), 'forecast'))).toEqual(['ESTIMATE_BASED']);
  });
  it('S-13: EPS ≤ 0 → NOT_MEANINGFUL; cél P/E ≤ 0 → INVALID_INPUT; hiányzó', () => {
    expectFailure(priceFromPe(d('18'), usd('0'), 'actual'), 'NOT_MEANINGFUL');
    expectFailure(priceFromPe(d('0'), usd('2'), 'actual'), 'INVALID_INPUT');
    expectFailure(priceFromPe(null, usd('2'), 'actual'), 'MISSING_INPUT');
  });
  it('dokumentált S-14: 20 / (0.10 × 100) = 2', () => {
    expect(okValue(peg(d('20'), d('0.10'), 'actual')).toFixed()).toBe('2');
    expect(warningCodes(peg(d('20'), d('0.10'), 'forecast'))).toEqual(['ESTIMATE_BASED']);
  });
  it('S-14: növekedés ≤ 0 vagy P/E ≤ 0 → NOT_MEANINGFUL; hiányzó', () => {
    expectFailure(peg(d('20'), d('0'), 'actual'), 'NOT_MEANINGFUL');
    expectFailure(peg(d('20'), d('-0.05'), 'actual'), 'NOT_MEANINGFUL');
    expectFailure(peg(d('-20'), d('0.1'), 'actual'), 'NOT_MEANINGFUL');
    expectFailure(peg(d('20'), null, 'actual'), 'MISSING_INPUT');
  });
  it('S-14 kerekítés: 25 / 7 pontossága', () => {
    expectClose(okValue(peg(d('25'), d('0.07'), 'actual')), '3.57142857142857');
  });
});

describe('S-15 Market Cap', () => {
  it('dokumentált: 44 × 50 = 2200', () => {
    expect(okValue(marketCap(usd('44'), d('50'))).amount.toFixed()).toBe('2200');
  });
  it('nulla ár → 0; negatív → INVALID_INPUT; hiányzó → MISSING_INPUT', () => {
    expect(okValue(marketCap(usd('0'), d('50'))).amount.toFixed()).toBe('0');
    expectFailure(marketCap(usd('-1'), d('50')), 'INVALID_INPUT');
    expectFailure(marketCap(usd('1'), d('-50')), 'INVALID_INPUT');
    expectFailure(marketCap(usd('1'), null), 'MISSING_INPUT');
  });
  it('szélsőséges: billiós kapitalizáció pontosan', () => {
    expect(okValue(marketCap(usd('234.56'), d('15000000000'))).amount.toFixed()).toBe(
      '3518400000000',
    );
  });
});

describe('S-29 FCF Yield, S-31 P/FCF', () => {
  it('dokumentált: 120 / 2200 = 0.054545…; 2200 / 120 = 18.333…', () => {
    expectClose(okValue(fcfYield(usd('120'), usd('2200'))), '0.0545454545454545');
    expectClose(okValue(priceToFcf(usd('2200'), usd('120'))), '18.3333333333333');
  });
  it('negatív FCF: hozam negatív (érvényes), P/FCF NOT_MEANINGFUL', () => {
    expectClose(okValue(fcfYield(usd('-22'), usd('2200'))), '-0.01');
    expectFailure(priceToFcf(usd('2200'), usd('-120')), 'NOT_MEANINGFUL');
    expectFailure(priceToFcf(usd('2200'), usd('0')), 'NOT_MEANINGFUL');
  });
  it('nulla / negatív kapitalizáció és hiányzó adat', () => {
    expectFailure(fcfYield(usd('120'), usd('0')), 'ZERO_DENOMINATOR');
    expectFailure(fcfYield(usd('120'), usd('-1')), 'INVALID_INPUT');
    expectFailure(priceToFcf(usd('-1'), usd('120')), 'INVALID_INPUT');
    expectFailure(priceToFcf(null, usd('120')), 'MISSING_INPUT');
  });
});

describe('S-30 Enterprise Value és X-05 EV/EBITDA', () => {
  const inputs = {
    marketCap: usd('2200'),
    totalDebt: usd('500'),
    cashAndEquivalents: usd('150'),
    preferredEquity: usd('0'),
    minorityInterest: usd('0'),
  };
  it('dokumentált: 2200 + 500 + 0 + 0 − 150 = 2550', () => {
    const result = enterpriseValue(inputs);
    expect(okValue(result).amount.toFixed()).toBe('2550');
    expect(warningCodes(result)).toEqual([]);
  });
  it('nem közölt elsőbbségi tőke / kisebbségi részesedés → 0 + ASSUMED_ZERO', () => {
    const result = enterpriseValue({
      ...inputs,
      preferredEquity: null,
      minorityInterest: usd('20'),
    });
    expect(okValue(result).amount.toFixed()).toBe('2570');
    expect(warningCodes(result)).toEqual(['ASSUMED_ZERO']);
  });
  it('hiányzó adósság vagy pénzeszköz → MISSING_INPUT; negatív tétel → INVALID_INPUT; eltérő pénznem', () => {
    expectFailure(enterpriseValue({ ...inputs, totalDebt: null }), 'MISSING_INPUT');
    expectFailure(enterpriseValue({ ...inputs, cashAndEquivalents: usd('-1') }), 'INVALID_INPUT');
    expectFailure(enterpriseValue({ ...inputs, minorityInterest: eur('1') }), 'CURRENCY_MISMATCH');
  });
  it('a sok pénzzel rendelkező cég EV-je negatív is lehet', () => {
    expect(
      okValue(enterpriseValue({ ...inputs, cashAndEquivalents: usd('3000') })).amount.toFixed(),
    ).toBe('-300');
  });
  it('dokumentált X-05: 2550 / (150 + 60) = 12.142857…', () => {
    expectClose(okValue(evToEbitda(usd('2550'), usd('150'), usd('60'))), '12.1428571428571');
  });
  it('X-05: EBITDA ≤ 0 → NOT_MEANINGFUL; hiányzó', () => {
    expectFailure(evToEbitda(usd('2550'), usd('-60'), usd('60')), 'NOT_MEANINGFUL');
    expectFailure(evToEbitda(usd('2550'), usd('-100'), usd('60')), 'NOT_MEANINGFUL');
    expectFailure(evToEbitda(usd('2550'), null, usd('60')), 'MISSING_INPUT');
  });
});

describe('S-32 Dividend Yield', () => {
  it('dokumentált: 0.60 / 44 = 0.013636…; forward becslés-jelöléssel', () => {
    expectClose(okValue(dividendYield(usd('0.60'), usd('44'))), '0.0136363636363636');
    expect(warningCodes(dividendYield(usd('0.60'), usd('44'), 'forecast'))).toEqual([
      'ESTIMATE_BASED',
    ]);
  });
  it('nulla osztalék → 0; nulla ár → ZERO_DENOMINATOR; negatív → INVALID_INPUT', () => {
    expect(okValue(dividendYield(usd('0'), usd('44'))).toFixed()).toBe('0');
    expectFailure(dividendYield(usd('1'), usd('0')), 'ZERO_DENOMINATOR');
    expectFailure(dividendYield(usd('1'), usd('-44')), 'INVALID_INPUT');
    expectFailure(dividendYield(usd('-1'), usd('44')), 'INVALID_INPUT');
  });
  it('az osztalék pénzneme eltér a kereskedésitől → CURRENCY_MISMATCH; hiányzó', () => {
    expectFailure(dividendYield(eur('0.60'), usd('44')), 'CURRENCY_MISMATCH');
    expectFailure(dividendYield(null, usd('44')), 'MISSING_INPUT');
  });
});

describe('X-03 P/S és X-04 P/B', () => {
  it('dokumentált: 2200 / 1000 = 2.2; 2200 / 800 = 2.75', () => {
    expect(okValue(priceToSales(usd('2200'), usd('1000'))).toFixed()).toBe('2.2');
    expect(okValue(priceToBook(usd('2200'), usd('800'))).toFixed()).toBe('2.75');
  });
  it('nevező ≤ 0 → NOT_MEANINGFUL; negatív kapitalizáció → INVALID_INPUT; hiányzó', () => {
    expectFailure(priceToSales(usd('2200'), usd('0')), 'NOT_MEANINGFUL');
    expectFailure(priceToBook(usd('2200'), usd('-800')), 'NOT_MEANINGFUL');
    expectFailure(priceToBook(usd('-1'), usd('800')), 'INVALID_INPUT');
    expectFailure(priceToSales(usd('2200'), null), 'MISSING_INPUT');
  });
});
