import { describe, expect, it } from 'vitest';
import { d } from '@/domain/formulas/test-helpers';
import { priceRange } from './price-range';

describe('priceRange (52 hetes sáv)', () => {
  it('a napi csúcs / mélypont, ezek hiányában a záróár; az időszakon kívüli nap kimarad', () => {
    const result = priceRange(
      [
        { date: '2025-12-01', high: d('999'), low: d('1'), close: d('50') },
        { date: '2026-03-02', high: d('120'), low: d('95'), close: d('100') },
        { date: '2026-01-05', high: null, low: null, close: d('90') },
        { date: '2026-12-18', high: d('130.5'), low: d('125'), close: d('128') },
      ],
      '2025-12-19',
      '2026-12-18',
    );
    expect(result).not.toBeNull();
    expect(result?.high.toFixed()).toBe('130.5');
    expect(result?.highDate).toBe('2026-12-18');
    expect(result?.low.toFixed()).toBe('90');
    expect(result?.lowDate).toBe('2026-01-05');
    expect(result?.firstDate).toBe('2026-01-05');
    expect(result?.lastDate).toBe('2026-12-18');
    expect(result?.observationCount).toBe(3);
  });

  it('nincs megfigyelés → null (nem 0)', () => {
    expect(priceRange([], '2025-12-19', '2026-12-18')).toBeNull();
  });
});
