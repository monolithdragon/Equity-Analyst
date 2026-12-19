import type { CurrencyCode } from './currency';
import { dec, type Dec, toDecimalString } from './decimal';

/** Pénzösszeg: pontos decimális összeg + pénznem. Különböző pénznemű összegek nem kombinálhatók átváltás nélkül. */
export interface Money {
  readonly amount: Dec;
  readonly currency: CurrencyCode;
}

/** Pénzművelet eredménye: siker, vagy pénznemeltérés (nem kivétel, mert várható helyzet). */
export type MoneyResult =
  | { ok: true; value: Money }
  | { ok: false; reason: 'CURRENCY_MISMATCH'; currencies: readonly [CurrencyCode, CurrencyCode] };

/** A rétegek között szövegként utazó pénzösszeg (ADR-0004). */
export interface MoneyDto {
  amount: string;
  currency: CurrencyCode;
}

export function money(amount: string | Dec, currency: CurrencyCode): Money {
  return { amount: dec(amount), currency };
}

function combine(a: Money, b: Money, operation: (x: Dec, y: Dec) => Dec): MoneyResult {
  if (a.currency !== b.currency) {
    return { ok: false, reason: 'CURRENCY_MISMATCH', currencies: [a.currency, b.currency] };
  }
  return { ok: true, value: { amount: operation(a.amount, b.amount), currency: a.currency } };
}

export function addMoney(a: Money, b: Money): MoneyResult {
  return combine(a, b, (x, y) => x.plus(y));
}

export function subtractMoney(a: Money, b: Money): MoneyResult {
  return combine(a, b, (x, y) => x.minus(y));
}

/** Pénzösszeg szorzása mértékegység nélküli számmal (pl. darabszám × ár). Köztes kerekítés nincs. */
export function multiplyMoney(value: Money, factor: Dec): Money {
  return { amount: value.amount.times(factor), currency: value.currency };
}

export function serializeMoney(value: Money): MoneyDto {
  return { amount: toDecimalString(value.amount), currency: value.currency };
}
