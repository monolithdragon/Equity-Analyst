import { type CalcResult, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { moneyUnit } from '@/domain/shared/unit';
import {
  checkNonNegative,
  currencyOf,
  DENOMINATOR,
  moneyRatio,
  prepare,
  sumWithReported,
  ZERO,
} from '../calc-helpers';
import { warning } from '../warnings';

export interface OperatingCashFlowComponents {
  readonly netIncome: Money | null;
  readonly depreciationAmortization: Money | null;
  readonly otherNonCash: Money | null;
  readonly increaseInWorkingCapital: Money | null;
}

/**
 * S-22 – Működési cash flow (közvetett módszer): `netIncome + D&A + otherNonCash − increaseInWorkingCapital`.
 * Elsődlegesen a közölt érték; a számítás csak ellenőrzés. (US GAAP: a fizetett kamat az OCF-ben van;
 * IFRS-nél lehet a finanszírozási cash flow-ban is.)
 */
export function operatingCashFlow(
  components: OperatingCashFlowComponents,
  reported: Money | null = null,
): CalcResult<Money> {
  return sumWithReported('S-22', { ...components }, reported, (values) =>
    values.netIncome.amount
      .plus(values.depreciationAmortization.amount)
      .plus(values.otherNonCash.amount)
      .minus(values.increaseInWorkingCapital.amount),
  );
}

/**
 * S-23 – CapEx: `|purchasesOfPpe| (+ |purchasesOfIntangibles|)`. Belső konvenció: pozitív nagyság
 * (a kimutatások gyakran negatív előjellel közlik).
 */
export function capex(
  purchasesOfPpe: Money | null,
  purchasesOfIntangibles: Money | null = null,
  options: { readonly includeIntangibles?: boolean } = {},
): CalcResult<Money> {
  const required = options.includeIntangibles
    ? { purchasesOfPpe, purchasesOfIntangibles }
    : { purchasesOfPpe };
  const prepared = prepare('S-23', required);
  if (!prepared.ok) return prepared.failure;
  const currency = currencyOf(prepared);
  const value = Object.values(required).reduce(
    (sum, item) => sum.plus((item as Money).amount.abs()),
    ZERO,
  );
  return success('S-23', money(value, currency), moneyUnit(currency), prepared.inputs);
}

/** S-24 – Egyszerűsített FCF: `ocf − capex` (nem azonos az FCFF-fel és az FCFE-vel). A CapEx pozitív nagyság. */
export function simplifiedFcf(ocf: Money | null, capexAmount: Money | null): CalcResult<Money> {
  const prepared = prepare('S-24', { ocf, capex: capexAmount });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkNonNegative('S-24', inputs, { capex: values.capex.amount });
  if (invalid) return invalid;
  const currency = currencyOf(prepared);
  return success(
    'S-24',
    money(values.ocf.amount.minus(values.capex.amount), currency),
    moneyUnit(currency),
    inputs,
  );
}

/** S-25 – FCF-árrés: `fcf / revenue` (nevezőszabály mint S-03). */
export function fcfMargin(freeCashFlow: Money | null, revenue: Money | null): CalcResult<Dec> {
  return moneyRatio(
    'S-25',
    { name: 'fcf', value: freeCashFlow },
    { name: 'revenue', value: revenue },
    DENOMINATOR.positiveOrNotMeaningful,
  );
}

/** S-26 – FCF-konverzió: `fcf / netIncome`. `netIncome ≤ 0` → `NOT_MEANINGFUL`. */
export function fcfConversion(
  freeCashFlow: Money | null,
  netIncome: Money | null,
): CalcResult<Dec> {
  return moneyRatio(
    'S-26',
    { name: 'fcf', value: freeCashFlow },
    { name: 'netIncome', value: netIncome },
    DENOMINATOR.positiveMeaningful,
  );
}

/** S-27 – Osztalék utáni FCF: `fcf − dividendsPaid` (a kifizetett osztalék pozitív nagyság). */
export function fcfAfterDividend(
  freeCashFlow: Money | null,
  dividendsPaid: Money | null,
): CalcResult<Money> {
  const prepared = prepare('S-27', { fcf: freeCashFlow, dividendsPaid });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkNonNegative('S-27', inputs, { dividendsPaid: values.dividendsPaid.amount });
  if (invalid) return invalid;
  const currency = currencyOf(prepared);
  return success(
    'S-27',
    money(values.fcf.amount.minus(values.dividendsPaid.amount), currency),
    moneyUnit(currency),
    inputs,
  );
}

/**
 * S-28 – Osztalék és adósságtörlesztés utáni FCF: `fcf − dividendsPaid − debtRepayment` (bruttó törlesztés;
 * az új hitelfelvétel nem nettósítódik – ezt `GROSS_DEBT_REPAYMENT` figyelmeztetés jelzi).
 */
export function fcfAfterDividendAndDebt(
  freeCashFlow: Money | null,
  dividendsPaid: Money | null,
  debtRepayment: Money | null,
): CalcResult<Money> {
  const prepared = prepare('S-28', { fcf: freeCashFlow, dividendsPaid, debtRepayment });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkNonNegative('S-28', inputs, {
    dividendsPaid: values.dividendsPaid.amount,
    debtRepayment: values.debtRepayment.amount,
  });
  if (invalid) return invalid;
  const currency = currencyOf(prepared);
  const value = values.fcf.amount
    .minus(values.dividendsPaid.amount)
    .minus(values.debtRepayment.amount);
  return success('S-28', money(value, currency), moneyUnit(currency), inputs, [
    warning('GROSS_DEBT_REPAYMENT'),
  ]);
}
