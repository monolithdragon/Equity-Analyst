import { type CalcResult, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { moneyUnit } from '@/domain/shared/unit';
import { checkRateAboveMinusOne, currencyOf, fail, ONE, prepare } from '../calc-helpers';
import { warning } from '../warnings';

/** S-35 – Jelenérték: `pv = fv / (1 + r)^n`. Érvényes: `r > −1`, `n ≥ 0`. */
export function presentValue(
  futureValue: Money | null,
  rate: Dec | null,
  periods: Dec | null,
): CalcResult<Money> {
  const prepared = prepare('S-35', { futureValue, rate, periods });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkRateAboveMinusOne('S-35', inputs, { rate: values.rate });
  if (invalid) return invalid;
  if (values.periods.lt(0))
    return fail('S-35', 'INVALID_INPUT', 'Az időszakok száma nem lehet negatív.', inputs);
  const currency = currencyOf(prepared);
  const value = values.futureValue.amount.div(ONE.plus(values.rate).pow(values.periods));
  return success('S-35', money(value, currency), moneyUnit(currency), inputs);
}

/**
 * S-36 / E-02 – Jövőérték: `fv = pv × (1 + r)^n`.
 * E-02-nél a ráta feltételezés, nem előrejelzés – ezt `ASSUMPTION_BASED` figyelmeztetés jelzi.
 */
export function futureValue(
  presentValueAmount: Money | null,
  rate: Dec | null,
  periods: Dec | null,
  formulaId: 'S-36' | 'E-02' = 'S-36',
): CalcResult<Money> {
  const prepared = prepare(formulaId, { presentValue: presentValueAmount, rate, periods });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkRateAboveMinusOne(formulaId, inputs, { rate: values.rate });
  if (invalid) return invalid;
  if (values.periods.lt(0))
    return fail(formulaId, 'INVALID_INPUT', 'Az időszakok száma nem lehet negatív.', inputs);
  const currency = currencyOf(prepared);
  const value = values.presentValue.amount.times(ONE.plus(values.rate).pow(values.periods));
  const warnings = formulaId === 'E-02' ? [warning('ASSUMPTION_BASED')] : [];
  return success(formulaId, money(value, currency), moneyUnit(currency), inputs, warnings);
}

/**
 * S-49 – Kamatos kamat: `amount = principal × (1 + r/m)^(m × t)`.
 * `m` (évenkénti kamatozások száma) egész és ≥ 1; `t` (év) ≥ 0; a tőke nem lehet negatív.
 */
export function compoundInterest(
  principal: Money | null,
  nominalAnnualRate: Dec | null,
  compoundingsPerYear: Dec | null,
  years: Dec | null,
): CalcResult<Money> {
  const prepared = prepare('S-49', { principal, nominalAnnualRate, compoundingsPerYear, years });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  if (values.principal.amount.lt(0))
    return fail('S-49', 'INVALID_INPUT', 'A tőke nem lehet negatív.', inputs);
  if (!values.compoundingsPerYear.isInteger() || values.compoundingsPerYear.lt(1)) {
    return fail(
      'S-49',
      'INVALID_INPUT',
      'A kamatozások száma évente legalább 1 egész szám.',
      inputs,
    );
  }
  if (values.years.lt(0))
    return fail('S-49', 'INVALID_INPUT', 'Az évek száma nem lehet negatív.', inputs);
  const periodRate = values.nominalAnnualRate.div(values.compoundingsPerYear);
  const invalid = checkRateAboveMinusOne('S-49', inputs, { periodRate });
  if (invalid) return invalid;
  const currency = currencyOf(prepared);
  const value = values.principal.amount.times(
    ONE.plus(periodRate).pow(values.compoundingsPerYear.times(values.years)),
  );
  return success('S-49', money(value, currency), moneyUnit(currency), inputs);
}
