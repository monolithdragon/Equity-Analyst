import { describe, expect, it } from 'vitest';
import { d, eur, expectClose, expectFailure, okValue, usd, warningCodes } from '../test-helpers';
import { effectiveTaxRate, roic } from './roic';

describe('X-15 Effective Tax Rate', () => {
  it('dokumentált: 30 / 140 = 0.214285714…', () => {
    expectClose(okValue(effectiveTaxRate(usd('30'), usd('140'))), '0.214285714285714');
  });
  it('nulla adó → 0; adózás előtti eredmény ≤ 0 → NOT_MEANINGFUL', () => {
    expect(okValue(effectiveTaxRate(usd('0'), usd('140'))).toFixed()).toBe('0');
    expectFailure(effectiveTaxRate(usd('30'), usd('0')), 'NOT_MEANINGFUL');
    expectFailure(effectiveTaxRate(usd('30'), usd('-140')), 'NOT_MEANINGFUL');
  });
  it('[0, 0.5] tartományon kívül → NOT_MEANINGFUL (negatív adó, 50% fölött)', () => {
    expectFailure(effectiveTaxRate(usd('-5'), usd('140')), 'NOT_MEANINGFUL');
    expectFailure(effectiveTaxRate(usd('80'), usd('140')), 'NOT_MEANINGFUL');
    expect(okValue(effectiveTaxRate(usd('70'), usd('140'))).toFixed()).toBe('0.5');
  });
  it('hiányzó és eltérő pénznem', () => {
    expectFailure(effectiveTaxRate(null, usd('140')), 'MISSING_INPUT');
    expectFailure(effectiveTaxRate(eur('30'), usd('140')), 'CURRENCY_MISMATCH');
  });
});

describe('S-45 ROIC', () => {
  const closing = {
    totalEquity: usd('800'),
    totalDebt: usd('500'),
    cashAndEquivalents: usd('150'),
  };
  it('dokumentált: EBIT 150, t 0.20 → NOPAT 120; IC 1150 → 0.104347826…', () => {
    const result = roic({ ebit: usd('150'), effectiveTaxRate: d('0.20'), closing, opening: null });
    expectClose(okValue(result), '0.104347826086957');
    expect(warningCodes(result)).toEqual(['ENDING_CAPITAL_USED']);
    expect(result).toMatchObject({ inputs: { taxRateUsed: '0.2' } });
  });
  it('nyitó és záró befektetett tőke átlaga', () => {
    const opening = {
      totalEquity: usd('700'),
      totalDebt: usd('500'),
      cashAndEquivalents: usd('150'),
    };
    const result = roic({ ebit: usd('150'), effectiveTaxRate: d('0.20'), closing, opening });
    expect(okValue(result).toFixed()).toBe('0.1090909090909090909090909090909091');
    expect(warningCodes(result)).toEqual([]);
  });
  it('hiányzó vagy értelmetlen effektív kulcs → normalizált (alapértelmezés 0.21) figyelmeztetéssel', () => {
    const missing = roic({ ebit: usd('100'), effectiveTaxRate: null, closing, opening: null });
    expect(okValue(missing).toFixed()).toBe('0.06869565217391304347826086956521739');
    expect(warningCodes(missing)).toEqual(['NORMALIZED_TAX_RATE_USED', 'ENDING_CAPITAL_USED']);
    const custom = roic({
      ebit: usd('115'),
      effectiveTaxRate: d('0.7'),
      normalizedTaxRate: d('0'),
      closing,
      opening: null,
    });
    expect(okValue(custom).toFixed()).toBe('0.1');
  });
  it('hiányos nyitó adat → záró érték figyelmeztetéssel', () => {
    const opening = { totalEquity: null, totalDebt: usd('500'), cashAndEquivalents: usd('150') };
    expect(
      warningCodes(roic({ ebit: usd('150'), effectiveTaxRate: d('0.2'), closing, opening })),
    ).toEqual(['ENDING_CAPITAL_USED']);
  });
  it('befektetett tőke ≤ 0 → NOT_MEANINGFUL; hibás normalizált kulcs → INVALID_INPUT; hiányzó → MISSING_INPUT', () => {
    const negative = {
      totalEquity: usd('-600'),
      totalDebt: usd('500'),
      cashAndEquivalents: usd('150'),
    };
    expectFailure(
      roic({ ebit: usd('150'), effectiveTaxRate: d('0.2'), closing: negative, opening: null }),
      'NOT_MEANINGFUL',
    );
    expectFailure(
      roic({
        ebit: usd('150'),
        effectiveTaxRate: null,
        normalizedTaxRate: d('1'),
        closing,
        opening: null,
      }),
      'INVALID_INPUT',
    );
    expectFailure(
      roic({
        ebit: usd('150'),
        effectiveTaxRate: null,
        normalizedTaxRate: d('-0.1'),
        closing,
        opening: null,
      }),
      'INVALID_INPUT',
    );
    expectFailure(
      roic({ ebit: null, effectiveTaxRate: d('0.2'), closing, opening: null }),
      'MISSING_INPUT',
    );
    expectFailure(
      roic({
        ebit: usd('150'),
        effectiveTaxRate: d('0.2'),
        closing: { ...closing, totalDebt: null },
        opening: null,
      }),
      'MISSING_INPUT',
    );
  });
  it('negatív EBIT negatív ROIC-ot ad; eltérő pénznem → CURRENCY_MISMATCH', () => {
    expectClose(
      okValue(roic({ ebit: usd('-115'), effectiveTaxRate: d('0'), closing, opening: null })),
      '-0.1',
    );
    expectFailure(
      roic({ ebit: eur('150'), effectiveTaxRate: d('0.2'), closing, opening: null }),
      'CURRENCY_MISMATCH',
    );
  });
});
