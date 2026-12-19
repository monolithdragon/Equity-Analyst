import { describe, expect, it } from 'vitest';
import { NBSP } from './constants';
import {
  formatCompact,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  formatPercent,
} from './index';

describe('formatNumber', () => {
  it('ezres tagolás nem törhető szóközzel, tizedesvessző', () => {
    expect(formatNumber(1234567.891)).toBe(`1${NBSP}234${NBSP}567,89`);
  });
  it('négyjegyű számot is tagol', () => {
    expect(formatNumber(1234, { decimals: 0 })).toBe(`1${NBSP}234`);
  });
  it('félúton felfelé kerekít', () => {
    expect(formatNumber('1.005', { decimals: 2 })).toBe('1,01');
  });
  it('a decimális szöveg 17 értékes jegy felett is pontos (a szám nem!)', () => {
    const g = NBSP;
    expect(formatNumber('12345678901234567.89')).toBe(`12${g}345${g}678${g}901${g}234${g}567,89`);
    // A JavaScript-szám (double) csak ~17 értékes jegyet tárol, ezért a vége elveszik:
    expect(formatNumber(12345678901234567.89)).toBe(`12${g}345${g}678${g}901${g}234${g}568,00`);
  });
  it('negatív számnál valódi mínuszjel', () => {
    expect(formatNumber(-5.2, { decimals: 1 })).toBe('\u22125,2');
  });
  it('érvénytelen bemenetre hibát dob', () => {
    expect(() => formatNumber('abc')).toThrow(RangeError);
    expect(() => formatNumber(Number.NaN)).toThrow(RangeError);
  });
});

describe('formatPercent', () => {
  it('tört → százalék', () => {
    expect(formatPercent(0.1234)).toBe('12,34%');
  });
  it('negatív és előjeles', () => {
    expect(formatPercent(-0.052)).toBe('\u22125,20%');
    expect(formatPercent(0.05, { signDisplay: 'exceptZero' })).toBe('+5,00%');
  });
});

describe('formatMoney', () => {
  it('HUF tizedes nélkül, Ft jellel', () => {
    expect(formatMoney(1234567, 'HUF')).toBe(`1${NBSP}234${NBSP}567${NBSP}Ft`);
  });
  it('USD kóddal, két tizedessel', () => {
    expect(formatMoney(1234.5, 'USD')).toBe(`1${NBSP}234,50${NBSP}USD`);
  });
  it('kisbetűs kódot elfogad, érvénytelent elutasít', () => {
    expect(formatMoney('10', 'eur')).toBe(`10,00${NBSP}EUR`);
    expect(() => formatMoney(1, 'US')).toThrow(RangeError);
  });
});

describe('formatCompact', () => {
  it('milliárd és ezer', () => {
    expect(formatCompact(1234567890)).toBe(`1,23${NBSP}Mrd`);
    expect(formatCompact(999)).toBe('999');
  });
});

describe('formatDate / formatDateTime', () => {
  it('dátum magyar formátumban', () => {
    expect(formatDate('2026-12-19')).toBe('2026. 12. 19.');
  });
  it('időbélyeg budapesti idő szerint (télen UTC+1)', () => {
    expect(formatDateTime('2026-12-19T15:04:00Z')).toBe('2026. 12. 19. 16:04');
  });
  it('érvénytelen dátum', () => {
    expect(() => formatDate('2026-13-45')).toThrow(RangeError);
    expect(() => formatDate('19/12/2026')).toThrow(RangeError);
  });
  it('nem létező nap (a JavaScript továbbgörgetné március 2-ra)', () => {
    expect(() => formatDate('2026-02-30')).toThrow(RangeError);
  });
});
