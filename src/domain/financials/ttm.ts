import {
  commonCurrency,
  currencyMismatchFailure,
  describeInputs,
  fail,
  missingInputFailure,
  ZERO,
} from '@/domain/formulas/calc-helpers';
import { type CalcResult, success } from '@/domain/shared/calc-result';
import { type Money, money } from '@/domain/shared/money';
import type { Period } from '@/domain/shared/period';
import { moneyUnit } from '@/domain/shared/unit';

/** Egy negyedéves kimutatási tétel értéke (a hiányzó érték `null`, nem 0). */
export interface QuarterlyValue {
  readonly period: Period;
  readonly value: Money | null;
}

/** Forgalmi tétel (pl. árbevétel, nettó eredmény): 4 negyedév összege; állományi (pl. eszközök): legutóbbi negyedév. */
export type TtmItemKind = 'flow' | 'stock';

const QUARTERS_PER_YEAR = 4;
const QUARTER_NUMBER: Readonly<Record<string, number>> = { Q1: 1, Q2: 2, Q3: 3, Q4: 4 };

function quarterIndex(period: Period): number | null {
  const quarter = QUARTER_NUMBER[period.fiscalPeriod];
  return period.type !== 'Q' || period.fiscalYear === null || quarter === undefined
    ? null
    : period.fiscalYear * QUARTERS_PER_YEAR + quarter;
}

/**
 * X-14 – TTM (utolsó 12 hónap) aggregálás negyedéves adatokból. Forgalmi tételnél az utolsó 4 egymást követő
 * negyedév összege (kevesebb vagy hiányos → `MISSING_INPUT`); állományi tételnél a legutóbbi negyedév értéke.
 */
export function trailingTwelveMonths(
  quarters: readonly QuarterlyValue[],
  kind: TtmItemKind,
): CalcResult<Money> {
  const indexed = quarters.map((item) => ({ item, index: quarterIndex(item.period) }));
  const labels = indexed.map(
    ({ item }) => `${item.period.fiscalYear ?? '?'}${item.period.fiscalPeriod}`,
  );
  const inputs = describeInputs(
    Object.fromEntries(indexed.map(({ item }, i) => [labels[i], item.value])),
  );
  if (quarters.length === 0) return missingInputFailure('X-14', inputs, ['quarters']);
  if (indexed.some(({ index }) => index === null)) {
    return fail(
      'X-14',
      'INVALID_INPUT',
      'A TTM csak negyedéves (Q1–Q4, pénzügyi évvel jelölt) adatból számolható.',
      inputs,
    );
  }
  const sorted = [...indexed].sort((a, b) => (b.index as number) - (a.index as number));
  if (sorted.some((entry, i) => i > 0 && entry.index === sorted[i - 1].index)) {
    return fail('X-14', 'INVALID_INPUT', 'Ugyanaz a negyedév többször szerepel.', inputs);
  }
  const needed = kind === 'flow' ? QUARTERS_PER_YEAR : 1;
  const latest = sorted.slice(0, needed);
  const consecutive = latest.every(
    (entry, i) => i === 0 || entry.index === (latest[i - 1].index as number) - 1,
  );
  const missing = latest.flatMap((entry) =>
    entry.item.value === null ? [labels[indexed.indexOf(entry)]] : [],
  );
  if (latest.length < needed || !consecutive) {
    return missingInputFailure('X-14', inputs, ['4 egymást követő negyedév']);
  }
  if (missing.length > 0) return missingInputFailure('X-14', inputs, missing);
  const values = latest.map((entry) => entry.item.value as Money);
  const currency = commonCurrency(values);
  if (!currency.ok) return currencyMismatchFailure('X-14', inputs, currency.currencies);
  const total = values.reduce((sum, value) => sum.plus(value.amount), ZERO);
  return success('X-14', money(total, values[0].currency), moneyUnit(values[0].currency), inputs);
}
