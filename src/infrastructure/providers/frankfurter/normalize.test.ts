import { describe, expect, it } from 'vitest';
import { currencyCode } from '@/domain/shared/currency';
import { normalizeRates, type RatesExpectation } from './normalize';
import type { FrankfurterRate } from './schemas';

const EXPECT: RatesExpectation = {
  base: currencyCode('EUR'),
  quotes: [currencyCode('HUF'), currencyCode('USD')],
  latestAllowedDate: '2026-12-19',
};

const row = (overrides: Partial<FrankfurterRate> = {}): FrankfurterRate => ({
  date: '2026-12-18',
  base: 'EUR',
  quote: 'HUF',
  rate: 365.7,
  ...overrides,
});

describe('normalizeRates', () => {
  it('részleges válasz: a ki nem adott pénznem egyszerűen hiányzik', () => {
    const result = normalizeRates([row()], EXPECT);
    expect(result.ok && result.rates.map((rate) => rate.quote)).toEqual(['HUF']);
  });

  it('szöveges árfolyamot is pontosan átvesz', () => {
    const result = normalizeRates([row({ rate: '365.70' })], EXPECT);
    expect(result.ok && result.rates[0].rate.toFixed()).toBe('365.7');
  });

  it('a kért nappal megegyező dátum elfogadott', () => {
    expect(normalizeRates([row({ date: '2026-12-19' })], EXPECT).ok).toBe(true);
  });

  it.each([
    ['más bázis', row({ base: 'USD' }), 'unexpected base USD'],
    ['nem kért pénznem', row({ quote: 'GBP' }), 'unexpected quote GBP'],
    ['érvénytelen naptári nap', row({ date: '2026-02-30' }), 'invalid date 2026-02-30'],
    ['jövőbeli dátum', row({ date: '2026-12-20' }), 'rate date 2026-12-20 is in the future'],
    ['nulla árfolyam', row({ rate: 0 }), 'non-positive rate for HUF'],
    ['negatív árfolyam', row({ rate: -1 }), 'non-positive rate for HUF'],
    ['értelmezhetetlen árfolyam', row({ rate: 'N/A' }), 'invalid rate for HUF'],
  ])('%s → INVALID_RESPONSE', (_case, input, message) => {
    expect(normalizeRates([input], EXPECT)).toEqual({
      ok: false,
      code: 'INVALID_RESPONSE',
      message,
    });
  });

  it('duplikált pénznem → INVALID_RESPONSE', () => {
    expect(normalizeRates([row(), row()], EXPECT)).toEqual({
      ok: false,
      code: 'INVALID_RESPONSE',
      message: 'duplicate quote HUF',
    });
  });

  it('üres válasz → NOT_FOUND', () => {
    expect(normalizeRates([], EXPECT)).toMatchObject({ ok: false, code: 'NOT_FOUND' });
  });
});
