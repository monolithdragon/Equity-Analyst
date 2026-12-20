import {
  type CalcInputs,
  type CalcResult,
  type CalcWarning,
  success,
} from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { moneyUnit } from '@/domain/shared/unit';
import {
  checkNonNegative,
  currencyOf,
  DENOMINATOR,
  fail,
  type Failure,
  moneyRatio,
  prepare,
  sumWithReported,
  ZERO,
} from '../calc-helpers';
import { warning } from '../warnings';

/** S-16 – Összes eszköz: `currentAssets + nonCurrentAssets`; a közölt érték az elsődleges. */
export function totalAssets(
  currentAssets: Money | null,
  nonCurrentAssets: Money | null,
  reported: Money | null = null,
): CalcResult<Money> {
  return sumWithReported('S-16', { currentAssets, nonCurrentAssets }, reported, (values) =>
    values.currentAssets.amount.plus(values.nonCurrentAssets.amount),
  );
}

/** S-17 – Összes kötelezettség: `currentLiabilities + nonCurrentLiabilities`; a közölt érték az elsődleges. */
export function totalLiabilities(
  currentLiabilities: Money | null,
  nonCurrentLiabilities: Money | null,
  reported: Money | null = null,
): CalcResult<Money> {
  return sumWithReported(
    'S-17',
    { currentLiabilities, nonCurrentLiabilities },
    reported,
    (values) => values.currentLiabilities.amount.plus(values.nonCurrentLiabilities.amount),
  );
}

/**
 * S-18 – Saját tőke: `totalAssets − totalLiabilities`. Negatív saját tőke érvényes, `NEGATIVE_EQUITY` figyelmeztetéssel.
 * Értékeléshez az anyavállalatra jutó saját tőkét kell használni, ha elérhető.
 */
export function equity(
  totalAssetsAmount: Money | null,
  totalLiabilitiesAmount: Money | null,
): CalcResult<Money> {
  return sumWithReported(
    'S-18',
    { totalAssets: totalAssetsAmount, totalLiabilities: totalLiabilitiesAmount },
    null,
    (values) => values.totalAssets.amount.minus(values.totalLiabilities.amount),
    (value) => (value.lt(0) ? [warning('NEGATIVE_EQUITY')] : []),
  );
}

export interface DebtInputs {
  readonly shortTermDebt: Money | null;
  readonly longTermDebt: Money | null;
  /** Csak `includeLeases: true` esetén kötelező. */
  readonly leaseLiabilities?: Money | null;
}

export interface NetDebtInputs extends DebtInputs {
  readonly cashAndEquivalents: Money | null;
  /** Csak `subtractShortTermInvestments: true` esetén kötelező. */
  readonly shortTermInvestments?: Money | null;
}

export interface NetDebtOptions {
  /** A lízingkötelezettség bevonása (alapértelmezés: nem). */
  readonly includeLeases?: boolean;
  /** A rövid távú befektetések levonása (alapértelmezés: nem). */
  readonly subtractShortTermInvestments?: boolean;
}

function debtComponents(
  inputsData: DebtInputs,
  options: NetDebtOptions,
): Record<string, Money | null> {
  return {
    shortTermDebt: inputsData.shortTermDebt,
    longTermDebt: inputsData.longTermDebt,
    ...(options.includeLeases ? { leaseLiabilities: inputsData.leaseLiabilities ?? null } : {}),
  };
}

/** Összeg a kötelező tételekből (a `prepare` után, így minden tétel megvan); negatív tétel → `INVALID_INPUT`. */
function sumComponents(
  components: Record<string, Money | null>,
  inputs: CalcInputs,
): { ok: true; amounts: Record<string, Dec> } | { ok: false; failure: Failure } {
  const amounts = Object.fromEntries(
    Object.entries(components).map(([key, value]) => [key, (value as Money).amount]),
  );
  const invalid = checkNonNegative('S-19', inputs, amounts);
  return invalid ? { ok: false, failure: invalid } : { ok: true, amounts };
}

/**
 * S-19 bemenete – Rövid lejáratú adósság a részeiből: `commercialPaper + currentPortionOfLongTermDebt`. Ha a forrás
 * közli az összesített értéket (`DebtCurrent`), az az elsődleges; a részek csak ellenőrzésre szolgálnak (> 0,5% eltérés →
 * figyelmeztetés). Hiányzó rész nem 0 → `MISSING_INPUT`.
 */
export function shortTermDebt(
  commercialPaper: Money | null,
  currentPortionOfLongTermDebt: Money | null,
  reported: Money | null = null,
): CalcResult<Money> {
  return sumWithReported(
    'S-19',
    { commercialPaper, currentPortionOfLongTermDebt },
    reported,
    (values) => values.commercialPaper.amount.plus(values.currentPortionOfLongTermDebt.amount),
  );
}

/** S-19 (első fele) – Teljes adósság: `shortTermDebt + longTermDebt (+ leaseLiabilities)`. Hiányzó tag nem 0. */
export function totalDebt(inputsData: DebtInputs, options: NetDebtOptions = {}): CalcResult<Money> {
  const components = debtComponents(inputsData, options);
  const prepared = prepare('S-19', components);
  if (!prepared.ok) return prepared.failure;
  const summed = sumComponents(components, prepared.inputs);
  if (!summed.ok) return summed.failure;
  const currency = currencyOf(prepared);
  const value = Object.values(summed.amounts).reduce((sum, amount) => sum.plus(amount), ZERO);
  const warnings = options.includeLeases ? [warning('LEASES_INCLUDED')] : [];
  return success('S-19', money(value, currency), moneyUnit(currency), prepared.inputs, warnings);
}

/**
 * S-19 – Nettó adósság: `totalDebt − cashAndEquivalents (− shortTermInvestments)`.
 * A lízing és a rövid távú befektetések kezelése konfigurálható, és a kimenet figyelmeztetésben jelzi.
 */
export function netDebt(
  inputsData: NetDebtInputs,
  options: NetDebtOptions = {},
): CalcResult<Money> {
  const debtKeys = Object.keys(debtComponents(inputsData, options));
  const components: Record<string, Money | null> = {
    ...debtComponents(inputsData, options),
    cashAndEquivalents: inputsData.cashAndEquivalents,
    ...(options.subtractShortTermInvestments
      ? { shortTermInvestments: inputsData.shortTermInvestments ?? null }
      : {}),
  };
  const prepared = prepare('S-19', components);
  if (!prepared.ok) return prepared.failure;
  const summed = sumComponents(components, prepared.inputs);
  if (!summed.ok) return summed.failure;
  const value = Object.entries(summed.amounts).reduce(
    (sum, [key, amount]) => (debtKeys.includes(key) ? sum.plus(amount) : sum.minus(amount)),
    ZERO,
  );
  const warnings: CalcWarning[] = [
    ...(options.includeLeases ? [warning('LEASES_INCLUDED')] : []),
    ...(options.subtractShortTermInvestments ? [warning('SHORT_TERM_INVESTMENTS_SUBTRACTED')] : []),
  ];
  const currency = currencyOf(prepared);
  return success('S-19', money(value, currency), moneyUnit(currency), prepared.inputs, warnings);
}

/** S-20 – Nettó pénzeszköz: `cashAndEquivalents − totalDebt` (= −nettó adósság). */
export function netCash(
  cashAndEquivalents: Money | null,
  totalDebtAmount: Money | null,
): CalcResult<Money> {
  const prepared = prepare('S-20', { cashAndEquivalents, totalDebt: totalDebtAmount });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkNonNegative('S-20', inputs, {
    cashAndEquivalents: values.cashAndEquivalents.amount,
    totalDebt: values.totalDebt.amount,
  });
  if (invalid) return invalid;
  const currency = currencyOf(prepared);
  const value = values.cashAndEquivalents.amount.minus(values.totalDebt.amount);
  return success('S-20', money(value, currency), moneyUnit(currency), inputs);
}

/** S-21 – Debt/Equity: `totalDebt / equity`. `equity ≤ 0` → `NOT_MEANINGFUL` („negatív saját tőke”). */
export function debtToEquity(
  totalDebtAmount: Money | null,
  equityAmount: Money | null,
): CalcResult<Dec> {
  if (totalDebtAmount !== null && totalDebtAmount.amount.lt(0)) {
    return fail('S-21', 'INVALID_INPUT', 'A teljes adósság nem lehet negatív.', {
      totalDebt: totalDebtAmount.amount.toFixed(),
    });
  }
  return moneyRatio(
    'S-21',
    { name: 'totalDebt', value: totalDebtAmount },
    { name: 'equity', value: equityAmount },
    DENOMINATOR.positiveMeaningful,
  );
}
