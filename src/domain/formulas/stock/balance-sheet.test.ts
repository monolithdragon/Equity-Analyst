import { describe, expect, it } from 'vitest';
import { eur, expectFailure, okValue, usd, warningCodes } from '../test-helpers';
import {
  debtToEquity,
  equity,
  netCash,
  netDebt,
  shortTermDebt,
  totalAssets,
  totalDebt,
  totalLiabilities,
} from './balance-sheet';

describe('S-16 Total Assets, S-17 Total Liabilities, S-18 Equity', () => {
  it('dokumentált: 600 + 1400 = 2000; 500 + 700 = 1200; 2000 − 1200 = 800', () => {
    expect(okValue(totalAssets(usd('600'), usd('1400'))).amount.toFixed()).toBe('2000');
    expect(okValue(totalLiabilities(usd('500'), usd('700'))).amount.toFixed()).toBe('1200');
    expect(okValue(equity(usd('2000'), usd('1200'))).amount.toFixed()).toBe('800');
  });
  it('a közölt érték az elsődleges, eltérés figyelmeztetéssel', () => {
    const result = totalAssets(usd('600'), usd('1400'), usd('2100'));
    expect(okValue(result).amount.toFixed()).toBe('2100');
    expect(warningCodes(result)).toEqual(['REPORTED_VALUE_DIFFERS']);
    expect(okValue(totalLiabilities(null, usd('700'), usd('1200'))).amount.toFixed()).toBe('1200');
  });
  it('negatív saját tőke érvényes, figyelmeztetéssel; nulla saját tőke figyelmeztetés nélkül', () => {
    const negative = equity(usd('1000'), usd('1200'));
    expect(okValue(negative).amount.toFixed()).toBe('-200');
    expect(warningCodes(negative)).toEqual(['NEGATIVE_EQUITY']);
    expect(warningCodes(equity(usd('1000'), usd('1000')))).toEqual([]);
  });
  it('hiányzó → MISSING_INPUT; eltérő pénznem → CURRENCY_MISMATCH', () => {
    expectFailure(totalAssets(usd('600'), null), 'MISSING_INPUT');
    expectFailure(equity(usd('2000'), eur('1200')), 'CURRENCY_MISMATCH');
  });
});

describe('S-19 bemenete – rövid lejáratú adósság a részeiből', () => {
  it('kereskedelmi papír + a hosszú lejáratú adósság rövid része (Apple-típusú közlés): 60 + 40 = 100', () => {
    expect(okValue(shortTermDebt(usd('60'), usd('40'))).amount.toFixed()).toBe('100');
  });
  it('a közölt összeg (DebtCurrent) az elsődleges; > 0,5% eltérés → figyelmeztetés; részek nélkül is', () => {
    const result = shortTermDebt(usd('60'), usd('40'), usd('110'));
    expect(okValue(result).amount.toFixed()).toBe('110');
    expect(warningCodes(result)).toEqual(['REPORTED_VALUE_DIFFERS']);
    expect(okValue(shortTermDebt(null, null, usd('110'))).amount.toFixed()).toBe('110');
  });
  it('hiányzó rész közölt összeg nélkül → MISSING_INPUT (nem 0); eltérő pénznem → CURRENCY_MISMATCH', () => {
    expectFailure(shortTermDebt(usd('60'), null), 'MISSING_INPUT');
    expectFailure(shortTermDebt(usd('60'), eur('40')), 'CURRENCY_MISMATCH');
  });
});

describe('S-19 Net Debt', () => {
  const base = {
    shortTermDebt: usd('100'),
    longTermDebt: usd('400'),
    cashAndEquivalents: usd('150'),
  };
  it('dokumentált: (100 + 400) − 150 = 350', () => {
    const result = netDebt(base);
    expect(okValue(result).amount.toFixed()).toBe('350');
    expect(warningCodes(result)).toEqual([]);
    expect(okValue(totalDebt(base)).amount.toFixed()).toBe('500');
  });
  it('lízing bevonása és rövid távú befektetések levonása – a kimenet jelzi', () => {
    const result = netDebt(
      { ...base, leaseLiabilities: usd('50'), shortTermInvestments: usd('30') },
      { includeLeases: true, subtractShortTermInvestments: true },
    );
    expect(okValue(result).amount.toFixed()).toBe('370');
    expect(warningCodes(result)).toEqual(['LEASES_INCLUDED', 'SHORT_TERM_INVESTMENTS_SUBTRACTED']);
    expect(
      warningCodes(totalDebt({ ...base, leaseLiabilities: usd('50') }, { includeLeases: true })),
    ).toEqual(['LEASES_INCLUDED']);
  });
  it('hiányzó adósságtag nem 0 → MISSING_INPUT (a bekapcsolt lízing is kötelező)', () => {
    expectFailure(netDebt({ ...base, longTermDebt: null }), 'MISSING_INPUT');
    expectFailure(netDebt(base, { includeLeases: true }), 'MISSING_INPUT');
    expectFailure(netDebt(base, { subtractShortTermInvestments: true }), 'MISSING_INPUT');
    expectFailure(totalDebt({ shortTermDebt: null, longTermDebt: usd('1') }), 'MISSING_INPUT');
  });
  it('nettó pénz esetén negatív; negatív tétel → INVALID_INPUT; eltérő pénznem', () => {
    expect(okValue(netDebt({ ...base, cashAndEquivalents: usd('800') })).amount.toFixed()).toBe(
      '-300',
    );
    expectFailure(netDebt({ ...base, cashAndEquivalents: usd('-1') }), 'INVALID_INPUT');
    expectFailure(totalDebt({ ...base, shortTermDebt: usd('-1') }), 'INVALID_INPUT');
    expectFailure(netDebt({ ...base, cashAndEquivalents: eur('150') }), 'CURRENCY_MISMATCH');
  });
});

describe('S-20 Net Cash és S-21 Debt/Equity', () => {
  it('dokumentált: 150 − 500 = −350; 500 − 200 = 300', () => {
    expect(okValue(netCash(usd('150'), usd('500'))).amount.toFixed()).toBe('-350');
    expect(okValue(netCash(usd('500'), usd('200'))).amount.toFixed()).toBe('300');
  });
  it('S-20: negatív tétel → INVALID_INPUT; hiányzó → MISSING_INPUT', () => {
    expectFailure(netCash(usd('-1'), usd('500')), 'INVALID_INPUT');
    expectFailure(netCash(usd('1'), null), 'MISSING_INPUT');
  });
  it('dokumentált S-21: 500 / 800 = 0.625; adósságmentes cég → 0', () => {
    expect(okValue(debtToEquity(usd('500'), usd('800'))).toFixed()).toBe('0.625');
    expect(okValue(debtToEquity(usd('0'), usd('800'))).toFixed()).toBe('0');
  });
  it('S-21: equity ≤ 0 → NOT_MEANINGFUL; negatív adósság → INVALID_INPUT; hiányzó', () => {
    expectFailure(debtToEquity(usd('500'), usd('0')), 'NOT_MEANINGFUL');
    expectFailure(debtToEquity(usd('500'), usd('-200')), 'NOT_MEANINGFUL');
    expectFailure(debtToEquity(usd('-500'), usd('800')), 'INVALID_INPUT');
    expectFailure(debtToEquity(null, usd('800')), 'MISSING_INPUT');
  });
});
