import type { CurrencyCode } from './currency';

/**
 * Egy érték mértékegysége. Az arányok törtként tárolódnak (`ratio`: 0.25 = 25%).
 * A `percentage_points` külön fogalom (két arány különbsége, pl. PEG-nél).
 */
export type Unit =
  | { readonly kind: 'money'; readonly currency: CurrencyCode }
  | { readonly kind: 'money_per_share'; readonly currency: CurrencyCode }
  | { readonly kind: 'ratio' }
  | { readonly kind: 'multiple' }
  | { readonly kind: 'percentage_points' }
  | { readonly kind: 'shares' }
  | { readonly kind: 'years' }
  | { readonly kind: 'days' }
  | { readonly kind: 'count' }
  | { readonly kind: 'number' };

export type UnitKind = Unit['kind'];

export const UNIT_RATIO: Unit = { kind: 'ratio' };
export const UNIT_MULTIPLE: Unit = { kind: 'multiple' };
export const UNIT_PERCENTAGE_POINTS: Unit = { kind: 'percentage_points' };
export const UNIT_SHARES: Unit = { kind: 'shares' };
export const UNIT_YEARS: Unit = { kind: 'years' };
export const UNIT_DAYS: Unit = { kind: 'days' };
export const UNIT_COUNT: Unit = { kind: 'count' };
export const UNIT_NUMBER: Unit = { kind: 'number' };

export function moneyUnit(currency: CurrencyCode): Unit {
  return { kind: 'money', currency };
}

export function moneyPerShareUnit(currency: CurrencyCode): Unit {
  return { kind: 'money_per_share', currency };
}
