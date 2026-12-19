import { expect } from 'vitest';
import type { CalcFailureReason, CalcResult } from '@/domain/shared/calc-result';
import { currencyCode } from '@/domain/shared/currency';
import { D, type Dec, dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';

/** Csak a tesztekben használt segédek (a lefedettségmérés kihagyja). */

export const USD = currencyCode('USD');
export const EUR = currencyCode('EUR');
export const HUF = currencyCode('HUF');
export const GBP = currencyCode('GBP');
export const GBX = currencyCode('GBX');

export const usd = (amount: string): Money => money(amount, USD);
export const eur = (amount: string): Money => money(amount, EUR);
export const huf = (amount: string): Money => money(amount, HUF);

/** Rövidítés a tesztekhez: szöveg → Decimal. */
export const d = (value: string): Dec => dec(value);

/** A sikeres eredmény értéke; sikertelen eredménynél érthető hibával bukik a teszt. */
export function okValue<T>(result: CalcResult<T>): T {
  if (!result.ok) {
    throw new Error(`Sikeres eredményt vártunk, de ${result.reason}: ${result.messageHu}`);
  }
  return result.value;
}

/** Relatív tűréssel egyezik-e (alapértelmezés 1e-9, a docs/06 0/9. pontja szerint). */
export function expectClose(
  actual: Dec | null,
  expected: string,
  relativeTolerance = '1e-9',
): void {
  if (actual === null) throw new Error(`Értéket vártunk (${expected}), de null érkezett.`);
  const target = new D(expected);
  const scale = D.max(target.abs(), 1);
  const ok = actual
    .minus(target)
    .abs()
    .lte(scale.times(new D(relativeTolerance)));
  expect(ok, `${actual.toFixed()} ≈ ${expected} (tűrés ${relativeTolerance})`).toBe(true);
}

export function expectFailure<T>(result: CalcResult<T>, reason: CalcFailureReason): void {
  expect(result).toMatchObject({ ok: false, reason });
}

export function warningCodes<T>(result: CalcResult<T>): string[] {
  return result.ok ? result.warnings.map((item) => item.code) : [];
}
