import { type CalcResult, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import type { Money } from '@/domain/shared/money';
import { UNIT_RATIO } from '@/domain/shared/unit';
import {
  checkDenominator,
  checkNonNegative,
  checkRateAboveMinusOne,
  DENOMINATOR,
  fail,
  ONE,
  prepare,
} from '../calc-helpers';
import { warning } from '../warnings';

export interface WaccInputs {
  /** A saját tőke piaci értéke (E). */
  readonly equityValue: Money | null;
  /** Az adósság értéke (D). */
  readonly debtValue: Money | null;
  /** Ke – a saját tőke költsége (pl. X-10). */
  readonly costOfEquity: Dec | null;
  /** Kd – az adósság költsége (adózás előtt). */
  readonly costOfDebt: Dec | null;
  /** Adókulcs (tört), 0 ≤ t < 1. */
  readonly taxRate: Dec | null;
}

/** X-09 – WACC: `E/(D+E) × Ke + D/(D+E) × Kd × (1 − t)`. `D + E = 0` → `ZERO_DENOMINATOR`. */
export function wacc(inputsData: WaccInputs): CalcResult<Dec> {
  const prepared = prepare('X-09', { ...inputsData });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const equity = values.equityValue.amount;
  const debt = values.debtValue.amount;
  const invalid =
    checkNonNegative('X-09', inputs, { equityValue: equity, debtValue: debt }) ??
    checkDenominator('X-09', inputs, equity.plus(debt), 'D + E', DENOMINATOR.positiveOrInvalid) ??
    checkRateAboveMinusOne('X-09', inputs, {
      costOfEquity: values.costOfEquity,
      costOfDebt: values.costOfDebt,
    });
  if (invalid) return invalid;
  if (values.taxRate.lt(0) || values.taxRate.gte(ONE)) {
    return fail('X-09', 'INVALID_INPUT', 'Az adókulcs 0 és 100% között kell legyen.', inputs);
  }
  const total = equity.plus(debt);
  const value = equity
    .div(total)
    .times(values.costOfEquity)
    .plus(debt.div(total).times(values.costOfDebt).times(ONE.minus(values.taxRate)));
  return success('X-09', value, UNIT_RATIO, inputs);
}

/** X-10 – A saját tőke költsége (CAPM): `rf + β × ERP`. Feltételezésen alapul. */
export function costOfEquityCapm(
  riskFreeRate: Dec | null,
  beta: Dec | null,
  equityRiskPremium: Dec | null,
): CalcResult<Dec> {
  const prepared = prepare('X-10', { riskFreeRate, beta, equityRiskPremium });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkRateAboveMinusOne('X-10', inputs, { riskFreeRate: values.riskFreeRate });
  if (invalid) return invalid;
  const value = values.riskFreeRate.plus(values.beta.times(values.equityRiskPremium));
  return success('X-10', value, UNIT_RATIO, inputs, [warning('ASSUMPTION_BASED')]);
}
