import { type CalcResult, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { moneyUnit } from '@/domain/shared/unit';
import { checkNonNegative, currencyOf, fail, ONE, prepare } from '../calc-helpers';
import { warning } from '../warnings';

export interface FcffInputs {
  readonly ebit: Money | null;
  /** Adókulcs (tört), 0 ≤ t < 1. */
  readonly taxRate: Dec | null;
  readonly depreciationAmortization: Money | null;
  /** Pozitív nagyság (S-23). */
  readonly capex: Money | null;
  /** A nettó forgótőke növekedése (csökkenésnél negatív). */
  readonly increaseInNetWorkingCapital: Money | null;
}

/** X-07 – FCFF: `EBIT × (1 − t) + D&A − capex − ΔNWC`. Hiányzó tag → `MISSING_INPUT`. */
export function fcff(inputsData: FcffInputs): CalcResult<Money> {
  const prepared = prepare('X-07', { ...inputsData });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  if (values.taxRate.lt(0) || values.taxRate.gte(ONE)) {
    return fail('X-07', 'INVALID_INPUT', 'Az adókulcs 0 és 100% között kell legyen.', inputs);
  }
  const invalid = checkNonNegative('X-07', inputs, {
    capex: values.capex.amount,
    depreciationAmortization: values.depreciationAmortization.amount,
  });
  if (invalid) return invalid;
  const currency = currencyOf(prepared);
  const value = values.ebit.amount
    .times(ONE.minus(values.taxRate))
    .plus(values.depreciationAmortization.amount)
    .minus(values.capex.amount)
    .minus(values.increaseInNetWorkingCapital.amount);
  return success('X-07', money(value, currency), moneyUnit(currency), inputs);
}

/** A kimutatás számviteli standardja; IFRS-nél a fizetett kamat besorolását ellenőrizni kell. */
export type AccountingStandard = 'US_GAAP' | 'IFRS';

export interface FcfeInputs {
  readonly ocf: Money | null;
  readonly capex: Money | null;
  readonly debtIssued: Money | null;
  readonly debtRepayment: Money | null;
  readonly accountingStandard: AccountingStandard | null;
}

/** X-08 – FCFE: `ocf − capex + (debtIssued − debtRepayment)`. IFRS-nél figyelmeztetés a kamat besorolása miatt. */
export function fcfe(inputsData: FcfeInputs): CalcResult<Money> {
  const { accountingStandard, ...amounts } = inputsData;
  const prepared = prepare('X-08', amounts);
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkNonNegative('X-08', inputs, {
    capex: values.capex.amount,
    debtIssued: values.debtIssued.amount,
    debtRepayment: values.debtRepayment.amount,
  });
  if (invalid) return invalid;
  const currency = currencyOf(prepared);
  const value = values.ocf.amount
    .minus(values.capex.amount)
    .plus(values.debtIssued.amount.minus(values.debtRepayment.amount));
  const warnings = accountingStandard === 'IFRS' ? [warning('IFRS_INTEREST_CLASSIFICATION')] : [];
  return success('X-08', money(value, currency), moneyUnit(currency), inputs, warnings);
}
