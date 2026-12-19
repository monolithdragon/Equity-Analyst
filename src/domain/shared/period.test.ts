import { describe, expect, it } from 'vitest';
import { DomainValidationError } from './errors';
import { createPeriod, isIsoDate, isSamePeriod } from './period';

describe('isIsoDate', () => {
  it('valós naptári napot elfogad', () => {
    expect(isIsoDate('2024-02-29')).toBe(true);
    expect(isIsoDate('2026-12-31')).toBe(true);
  });

  it.each(['2026-02-30', '2025-02-29', '2026-13-01', '2026-1-01', '20260101', ''])(
    'nem létező vagy rossz formátumú dátumot elutasít: %j',
    (input) => {
      expect(isIsoDate(input)).toBe(false);
    },
  );
});

describe('createPeriod', () => {
  it('pénzügyi évet hoz létre', () => {
    const period = createPeriod({
      type: 'FY',
      fiscalPeriod: 'FY',
      fiscalYear: 2025,
      startDate: '2025-01-01',
      endDate: '2025-12-31',
    });
    expect(period).toEqual({
      type: 'FY',
      fiscalPeriod: 'FY',
      fiscalYear: 2025,
      startDate: '2025-01-01',
      endDate: '2025-12-31',
    });
  });

  it('TTM időszakot kezdődátum nélkül is elfogad', () => {
    expect(
      createPeriod({
        type: 'TTM',
        fiscalPeriod: 'TTM',
        fiscalYear: null,
        startDate: null,
        endDate: '2026-09-30',
      }).type,
    ).toBe('TTM');
  });

  it('a kezdőnap nem lehet a zárónap után', () => {
    expect(() =>
      createPeriod({
        type: 'Q',
        fiscalPeriod: 'Q1',
        fiscalYear: 2026,
        startDate: '2026-04-01',
        endDate: '2026-03-31',
      }),
    ).toThrow(DomainValidationError);
  });

  it('az időszaktípus és a pénzügyi időszak összeillik (Q ↔ Q1…Q4)', () => {
    expect(() =>
      createPeriod({
        type: 'Q',
        fiscalPeriod: 'H1',
        fiscalYear: 2026,
        startDate: null,
        endDate: '2026-06-30',
      }),
    ).toThrow(DomainValidationError);
  });

  it('nem létező dátumot elutasít', () => {
    expect(() =>
      createPeriod({
        type: 'FY',
        fiscalPeriod: 'FY',
        fiscalYear: 2026,
        startDate: null,
        endDate: '2026-02-30',
      }),
    ).toThrow(DomainValidationError);
  });
});

describe('isSamePeriod', () => {
  it('a típus és a zárónap alapján hasonlít', () => {
    const q1 = createPeriod({
      type: 'Q',
      fiscalPeriod: 'Q1',
      fiscalYear: 2026,
      startDate: null,
      endDate: '2026-03-31',
    });
    const fy = createPeriod({
      type: 'FY',
      fiscalPeriod: 'FY',
      fiscalYear: 2026,
      startDate: null,
      endDate: '2026-03-31',
    });
    expect(isSamePeriod(q1, { ...q1 })).toBe(true);
    expect(isSamePeriod(q1, fy)).toBe(false);
  });
});
