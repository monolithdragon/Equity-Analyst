import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '@/domain/shared/errors';
import { d, expectClose, expectFailure, okValue } from '../test-helpers';
import { cagr, daysBetween, yearsBetween } from './cagr';

describe('S-34 / E-09 CAGR', () => {
  it('dokumentált S-34: (1610.51 / 1000)^(1/5) − 1 = 0.1', () => {
    expect(okValue(cagr(d('1000'), d('1610.51'), d('5'))).toFixed()).toBe('0.1');
  });
  it('dokumentált E-09: NAV 100 → 161.051, 5 év → 0.1', () => {
    const result = cagr(d('100'), d('161.051'), d('5'), 'E-09');
    expect(result.formulaId).toBe('E-09');
    expect(okValue(result).toFixed()).toBe('0.1');
  });
  it('nulla záró érték → −1 (teljes veszteség); változatlan érték → 0', () => {
    expect(okValue(cagr(d('100'), d('0'), d('3'))).toFixed()).toBe('-1');
    expect(okValue(cagr(d('100'), d('100'), d('3'))).toFixed()).toBe('0');
  });
  it('negatív vagy nulla kiinduló érték → NEGATIVE_BASE', () => {
    expectFailure(cagr(d('-100'), d('100'), d('3')), 'NEGATIVE_BASE');
    expectFailure(cagr(d('0'), d('100'), d('3')), 'NEGATIVE_BASE');
  });
  it('hiányzó → MISSING_INPUT; hibás (negatív záró, év ≤ 0) → INVALID_INPUT', () => {
    expectFailure(cagr(null, d('1'), d('1')), 'MISSING_INPUT');
    expectFailure(cagr(d('1'), d('-1'), d('1')), 'INVALID_INPUT');
    expectFailure(cagr(d('1'), d('2'), d('0')), 'INVALID_INPUT');
  });
  it('szélsőséges: tört év és nagyon nagy szorzó', () => {
    expectClose(okValue(cagr(d('100'), d('121'), d('2'))), '0.1');
    expectClose(okValue(cagr(d('1'), d('1000000'), d('0.5'))), '999999999999');
  });
  it('kerekítés: köztes kerekítés nélkül 1e-9-en belül', () => {
    expectClose(okValue(cagr(d('1000'), d('2000'), d('7'))), '0.104089513673812');
  });
});

describe('daysBetween / yearsBetween', () => {
  it('365 nap egy nem szökőévben; 365.25 nap = 1 év', () => {
    expect(daysBetween('2025-01-01', '2026-01-01')).toBe(365);
    expect(yearsBetween('2024-01-01', '2025-01-01').toFixed()).toBe(
      '1.002053388090349075975359342915811',
    );
  });
  it('érvénytelen dátum → DomainValidationError', () => {
    expect(() => daysBetween('2026-02-30', '2026-03-01')).toThrow(DomainValidationError);
  });
});
