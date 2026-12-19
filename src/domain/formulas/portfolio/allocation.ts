import { type CalcResult, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import type { Money } from '@/domain/shared/money';
import { UNIT_RATIO } from '@/domain/shared/unit';
import {
  checkDenominator,
  commonCurrency,
  currencyMismatchFailure,
  DENOMINATOR,
  describeInputs,
  describeList,
  fail,
  missingInputFailure,
  ZERO,
} from '../calc-helpers';
import { diversification, topNConcentration } from '../etf/concentration';

type ValueCheck =
  | { ok: true; values: readonly Money[]; total: Dec; inputs: ReturnType<typeof describeInputs> }
  | { ok: false; failure: CalcResult<never> };

function checkValues(formulaId: 'E-12' | 'P-08', values: readonly (Money | null)[]): ValueCheck {
  const inputs = describeInputs(describeList('value', values));
  if (values.length === 0)
    return { ok: false, failure: missingInputFailure(formulaId, inputs, ['values']) };
  const missing = values.flatMap((value, index) => (value === null ? [`value_${index}`] : []));
  if (missing.length > 0)
    return { ok: false, failure: missingInputFailure(formulaId, inputs, missing) };
  const present = values as readonly Money[];
  const currency = commonCurrency(present);
  if (!currency.ok)
    return { ok: false, failure: currencyMismatchFailure(formulaId, inputs, currency.currencies) };
  if (present.some((value) => value.amount.lt(0))) {
    return {
      ok: false,
      failure: fail(formulaId, 'INVALID_INPUT', 'Az érték nem lehet negatív.', inputs),
    };
  }
  const total = present.reduce((sum, value) => sum.plus(value.amount), ZERO);
  const invalid = checkDenominator(
    formulaId,
    inputs,
    total,
    'összérték',
    DENOMINATOR.positiveOrInvalid,
  );
  return invalid ? { ok: false, failure: invalid } : { ok: true, values: present, total, inputs };
}

/** E-12 – Súlyok a portfólióban: `w_i = value_i / Σ value_j` (azonos devizában; átváltás: P-14). */
export function weights(values: readonly (Money | null)[]): CalcResult<Dec[]> {
  const checked = checkValues('E-12', values);
  if (!checked.ok) return checked.failure;
  return success(
    'E-12',
    checked.values.map((value) => value.amount.div(checked.total)),
    UNIT_RATIO,
    checked.inputs,
  );
}

export interface AllocationItem {
  /** Eszköztípus, ország, szektor vagy deviza. */
  readonly bucket: string;
  readonly value: Money | null;
}

export interface AllocationBucket {
  readonly bucket: string;
  readonly value: Money;
  readonly weight: Dec;
}

/** P-08 – Eloszlás csoportonként: `w_bucket = Σ value_i∈bucket / Σ value`, csökkenő súly szerint. */
export function allocationBy(items: readonly AllocationItem[]): CalcResult<AllocationBucket[]> {
  const checked = checkValues(
    'P-08',
    items.map((item) => item.value),
  );
  if (!checked.ok) return checked.failure;
  const totals = new Map<string, Dec>();
  items.forEach((item, index) =>
    totals.set(item.bucket, (totals.get(item.bucket) ?? ZERO).plus(checked.values[index].amount)),
  );
  const currency = checked.values[0].currency;
  const buckets = [...totals.entries()]
    .map(([bucket, amount]) => ({
      bucket,
      value: { amount, currency },
      weight: amount.div(checked.total),
    }))
    .sort((a, b) => b.weight.cmp(a.weight));
  return success('P-08', buckets, UNIT_RATIO, checked.inputs);
}

export interface PortfolioConcentration {
  /** A 10 legnagyobb pozíció súlyának összege (E-15 a portfólióra). */
  readonly top10: Dec;
  /** Effektív pozíciószám (E-18 a portfólióra). */
  readonly effectiveCount: Dec;
  readonly positionCount: number;
}

/** P-09 – Top 10 koncentráció és effektív pozíciószám a portfólió súlyaira. */
export function portfolioConcentration(
  positionWeights: readonly (Dec | null)[],
): CalcResult<PortfolioConcentration> {
  const top = topNConcentration(positionWeights, 10, 'P-09');
  if (!top.ok) return top;
  const spread = diversification(positionWeights, 'P-09');
  if (!spread.ok) return spread;
  return success(
    'P-09',
    {
      top10: top.value,
      effectiveCount: spread.value.effectiveCount,
      positionCount: spread.value.holdingCount,
    },
    UNIT_RATIO,
    top.inputs,
    top.warnings,
  );
}
