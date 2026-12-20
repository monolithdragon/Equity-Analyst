import { describe, expect, it } from 'vitest';
import {
  EUR,
  USD,
  eur,
  expectFailure,
  okValue,
  usd,
  warningCodes,
} from '@/domain/formulas/test-helpers';
import { trailingDividendsPerShare } from './dividends';

describe('trailingDividendsPerShare (S-32 bemenete)', () => {
  it('az utolsó 365 nap ex-date szerinti osztalékait összegzi', () => {
    const result = trailingDividendsPerShare(
      [
        { exDate: '2026-11-10', amount: usd('0.26') },
        { exDate: '2026-08-11', amount: usd('0.26') },
        { exDate: '2026-05-12', amount: usd('0.25') },
        { exDate: '2026-02-09', amount: usd('0.25') },
        { exDate: '2025-11-10', amount: usd('0.25') },
      ],
      '2026-12-18',
      USD,
    );
    expect(okValue(result).amount.toFixed()).toBe('1.02');
    expect(warningCodes(result)).toEqual([]);
    expect(Object.keys(result.inputs)).toHaveLength(4);
  });

  it('az ablak határa: pontosan 365 napja nem számít, az asOf napja igen; jövőbeli nem', () => {
    const result = trailingDividendsPerShare(
      [
        { exDate: '2025-12-18', amount: eur('1') },
        { exDate: '2025-12-19', amount: eur('2') },
        { exDate: '2026-12-18', amount: eur('4') },
        { exDate: '2026-12-19', amount: eur('8') },
      ],
      '2026-12-18',
      EUR,
    );
    expect(okValue(result).amount.toFixed()).toBe('6');
  });

  it('nincs esemény az ablakban → 0, figyelmeztetéssel', () => {
    const result = trailingDividendsPerShare(
      [{ exDate: '2020-01-01', amount: usd('1') }],
      '2026-12-18',
      USD,
    );
    expect(okValue(result).amount.toFixed()).toBe('0');
    expect(warningCodes(result)).toEqual(['NO_DIVIDENDS_IN_LAST_12_MONTHS']);
  });

  it('eltérő pénznem → CURRENCY_MISMATCH; negatív → INVALID_INPUT; rossz dátum → INVALID_INPUT', () => {
    expectFailure(
      trailingDividendsPerShare([{ exDate: '2026-06-01', amount: eur('1') }], '2026-12-18', USD),
      'CURRENCY_MISMATCH',
    );
    expectFailure(
      trailingDividendsPerShare([{ exDate: '2026-06-01', amount: usd('-1') }], '2026-12-18', USD),
      'INVALID_INPUT',
    );
    expectFailure(trailingDividendsPerShare([], '2026-02-30', USD), 'INVALID_INPUT');
  });
});
