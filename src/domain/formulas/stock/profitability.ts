import { type CalcResult, type CalcWarning, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { moneyPerShareUnit, UNIT_RATIO } from '@/domain/shared/unit';
import {
  checkDenominator,
  currencyOf,
  DENOMINATOR,
  type DenominatorRule,
  fail,
  moneyRatio,
  prepare,
  sumWithReported,
  ZERO,
} from '../calc-helpers';
import { warning } from '../warnings';

/**
 * S-02 – Bruttó eredmény: `revenue − cogs`. Ha a forrás közli (`reported`), az az elsődleges.
 * Negatív eredmény érvényes, `NEGATIVE_GROSS_PROFIT` figyelmeztetéssel.
 */
export function grossProfit(
  revenue: Money | null,
  cogs: Money | null,
  reported: Money | null = null,
): CalcResult<Money> {
  return sumWithReported(
    'S-02',
    { revenue, cogs },
    reported,
    (values) => values.revenue.amount.minus(values.cogs.amount),
    (value) => (value.lt(0) ? [warning('NEGATIVE_GROSS_PROFIT')] : []),
  );
}

/** S-04 – Üzemi eredmény: `grossProfit − operatingExpenses`; a közölt érték az elsődleges. */
export function operatingIncome(
  grossProfitAmount: Money | null,
  operatingExpenses: Money | null,
  reported: Money | null = null,
): CalcResult<Money> {
  return sumWithReported(
    'S-04',
    { grossProfit: grossProfitAmount, operatingExpenses },
    reported,
    (values) => values.grossProfit.amount.minus(values.operatingExpenses.amount),
  );
}

export interface NetIncomeComponents {
  readonly operatingIncome: Money | null;
  readonly nonOperatingIncome: Money | null;
  readonly interestExpense: Money | null;
  readonly incomeTax: Money | null;
}

/**
 * S-06 – Nettó eredmény: `operatingIncome + nonOperatingIncome − interestExpense − incomeTax`.
 * Elsődleges a forrás által közölt, az anyavállalat részvényeseire jutó érték (`reported`).
 */
export function netIncome(
  components: NetIncomeComponents,
  reported: Money | null = null,
): CalcResult<Money> {
  return sumWithReported('S-06', { ...components }, reported, (values) =>
    values.operatingIncome.amount
      .plus(values.nonOperatingIncome.amount)
      .minus(values.interestExpense.amount)
      .minus(values.incomeTax.amount),
  );
}

function margin(
  formulaId: 'S-03' | 'S-05' | 'S-07',
  name: string,
  numerator: Money | null,
  revenue: Money | null,
) {
  return moneyRatio(
    formulaId,
    { name, value: numerator },
    { name: 'revenue', value: revenue },
    DENOMINATOR.positiveOrNotMeaningful,
  );
}

/** S-03 – Bruttó árrés: `grossProfit / revenue`. `revenue = 0` → `ZERO_DENOMINATOR`, `< 0` → `NOT_MEANINGFUL`. */
export function grossMargin(
  grossProfitAmount: Money | null,
  revenue: Money | null,
): CalcResult<Dec> {
  return margin('S-03', 'grossProfit', grossProfitAmount, revenue);
}

/** S-05 – Üzemi árrés: `operatingIncome / revenue`. */
export function operatingMargin(
  operatingIncomeAmount: Money | null,
  revenue: Money | null,
): CalcResult<Dec> {
  return margin('S-05', 'operatingIncome', operatingIncomeAmount, revenue);
}

/** S-07 – Nettó árrés: `netIncome / revenue`. */
export function netMargin(netIncomeAmount: Money | null, revenue: Money | null): CalcResult<Dec> {
  return margin('S-07', 'netIncome', netIncomeAmount, revenue);
}

export interface EpsInputs {
  readonly netIncome: Money | null;
  /** `null`: a forrás nem közölte → 0-nak tekintjük figyelmeztetéssel. A kifejezetten közölt 0 nem ad figyelmeztetést. */
  readonly preferredDividends: Money | null;
  readonly weightedSharesBasic: Dec | null;
  readonly weightedSharesDiluted: Dec | null;
}

/**
 * S-08 – EPS: `(netIncome − preferredDividends) / weightedShares`. A `variant` választja ki a részvényszámot
 * (alap vagy hígított). Ha mindkét részvényszám ismert és a hígított kisebb, figyelmeztetést ad.
 */
export function eps(
  inputsData: EpsInputs,
  variant: 'basic' | 'diluted' = 'diluted',
): CalcResult<Money> {
  const shares =
    variant === 'basic' ? inputsData.weightedSharesBasic : inputsData.weightedSharesDiluted;
  const prepared = prepare(
    'S-08',
    { netIncome: inputsData.netIncome, weightedShares: shares },
    {
      preferredDividends: inputsData.preferredDividends,
      weightedSharesBasic: inputsData.weightedSharesBasic,
      weightedSharesDiluted: inputsData.weightedSharesDiluted,
    },
  );
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkDenominator(
    'S-08',
    inputs,
    values.weightedShares,
    'weightedShares',
    DENOMINATOR.positiveOrInvalid,
  );
  if (invalid) return invalid;
  const warnings: CalcWarning[] = [];
  if (inputsData.preferredDividends === null)
    warnings.push(warning('PREFERRED_DIVIDENDS_ASSUMED_ZERO'));
  const { weightedSharesBasic: basic, weightedSharesDiluted: diluted } = inputsData;
  if (basic !== null && diluted !== null && diluted.lt(basic))
    warnings.push(warning('DILUTED_SHARES_BELOW_BASIC'));
  const preferred = inputsData.preferredDividends?.amount ?? ZERO;
  if (preferred.lt(0))
    return fail('S-08', 'INVALID_INPUT', 'Az elsőbbségi osztalék nem lehet negatív.', inputs);
  const currency = currencyOf(prepared);
  const value = values.netIncome.amount.minus(preferred).div(values.weightedShares);
  return success('S-08', money(value, currency), moneyPerShareUnit(currency), inputs, warnings);
}

/**
 * Megtérülési mutató átlagos (nyitó és záró) nevezővel. Ha csak a záró érték ismert, azzal számol
 * `ENDING_VALUE_USED` figyelmeztetéssel.
 */
function returnOnAverage(
  formulaId: 'X-01' | 'X-02',
  netIncomeAmount: Money | null,
  closing: Money | null,
  opening: Money | null,
  name: string,
  rule: DenominatorRule,
): CalcResult<Dec> {
  const prepared = prepare(
    formulaId,
    { netIncome: netIncomeAmount, [`${name}Closing`]: closing },
    { [`${name}Opening`]: opening },
  );
  if (!prepared.ok) return prepared.failure;
  const closingAmount = (closing as Money).amount;
  const denominator = opening === null ? closingAmount : closingAmount.plus(opening.amount).div(2);
  const invalid = checkDenominator(
    formulaId,
    prepared.inputs,
    denominator,
    `átlagos ${name}`,
    rule,
  );
  if (invalid) return invalid;
  const warnings = opening === null ? [warning('ENDING_VALUE_USED')] : [];
  return success(
    formulaId,
    (netIncomeAmount as Money).amount.div(denominator),
    UNIT_RATIO,
    prepared.inputs,
    warnings,
  );
}

/** X-01 – ROE: `netIncome / avg(equity)`. `equity ≤ 0` → `NOT_MEANINGFUL`. */
export function returnOnEquity(
  netIncomeAmount: Money | null,
  closingEquity: Money | null,
  openingEquity: Money | null = null,
): CalcResult<Dec> {
  return returnOnAverage(
    'X-01',
    netIncomeAmount,
    closingEquity,
    openingEquity,
    'equity',
    DENOMINATOR.positiveMeaningful,
  );
}

/** X-02 – ROA: `netIncome / avg(totalAssets)`. `assets ≤ 0` → `INVALID_INPUT`. */
export function returnOnAssets(
  netIncomeAmount: Money | null,
  closingTotalAssets: Money | null,
  openingTotalAssets: Money | null = null,
): CalcResult<Dec> {
  return returnOnAverage(
    'X-02',
    netIncomeAmount,
    closingTotalAssets,
    openingTotalAssets,
    'totalAssets',
    DENOMINATOR.positiveValid,
  );
}
