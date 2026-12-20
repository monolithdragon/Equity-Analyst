import { describe, expect, it } from 'vitest';
import { parsePeriodParam } from './period-param';

describe('parsePeriodParam', () => {
  it('engedélyezett érték → az; hiányzó / ismeretlen / nem engedélyezett → az első', () => {
    const allowed = ['FY', 'Q', 'TTM'] as const;
    expect(parsePeriodParam('Q', allowed)).toBe('Q');
    expect(parsePeriodParam(['TTM', 'Q'], allowed)).toBe('TTM');
    expect(parsePeriodParam(undefined, allowed)).toBe('FY');
    expect(parsePeriodParam('XYZ', allowed)).toBe('FY');
    expect(parsePeriodParam('TTM', ['FY', 'Q'] as const)).toBe('FY');
  });
});
