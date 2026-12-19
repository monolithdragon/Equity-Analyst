import { type CalcResult, type CalcWarning, success } from '@/domain/shared/calc-result';
import { D, type Dec } from '@/domain/shared/decimal';
import type { Money } from '@/domain/shared/money';
import { UNIT_RATIO } from '@/domain/shared/unit';
import { checkDenominator, DENOMINATOR, describeInputs, fail, ONE, prepare } from '../calc-helpers';
import { warning } from '../warnings';

/** Az effektív adókulcs értelmezhető tartománya (X-15, S-45). */
const MAX_PLAUSIBLE_TAX_RATE = new D('0.5');
/** A normalizált adókulcs alapértelmezése (S-45). */
export const DEFAULT_NORMALIZED_TAX_RATE = new D('0.21');

/**
 * X-15 – Effektív adókulcs: `incomeTax / pretaxIncome`. Nem pozitív adózás előtti eredmény, vagy
 * [0, 0.5] tartományon kívüli eredmény → `NOT_MEANINGFUL` (ilyenkor az S-45 a normalizált kulcsot használja).
 */
export function effectiveTaxRate(
  incomeTax: Money | null,
  pretaxIncome: Money | null,
): CalcResult<Dec> {
  const prepared = prepare('X-15', { incomeTax, pretaxIncome });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkDenominator(
    'X-15',
    inputs,
    values.pretaxIncome.amount,
    'pretaxIncome',
    DENOMINATOR.positiveMeaningful,
  );
  if (invalid) return invalid;
  const rate = values.incomeTax.amount.div(values.pretaxIncome.amount);
  if (rate.lt(0) || rate.gt(MAX_PLAUSIBLE_TAX_RATE)) {
    return fail(
      'X-15',
      'NOT_MEANINGFUL',
      'Az effektív adókulcs a 0–50% tartományon kívül esik.',
      inputs,
    );
  }
  return success('X-15', rate, UNIT_RATIO, inputs);
}

/** A befektetett tőke finanszírozási oldali összetevői egy mérlegfordulónapon. */
export interface CapitalSnapshot {
  readonly totalEquity: Money | null;
  readonly totalDebt: Money | null;
  readonly cashAndEquivalents: Money | null;
}

export interface RoicInputs {
  readonly ebit: Money | null;
  /** Effektív adókulcs (X-15); `null` vagy [0, 0.5]-en kívüli érték esetén a normalizált kulcs érvényes. */
  readonly effectiveTaxRate: Dec | null;
  /** Felhasználói beállítás; alapértelmezés 0.21. */
  readonly normalizedTaxRate?: Dec;
  readonly closing: CapitalSnapshot;
  /** A nyitó érték; ha hiányzik (vagy hiányos), a záró értékkel számolunk figyelmeztetéssel. */
  readonly opening: CapitalSnapshot | null;
}

function investedCapital(snapshot: CapitalSnapshot): Dec | null {
  const { totalEquity, totalDebt, cashAndEquivalents } = snapshot;
  if (totalEquity === null || totalDebt === null || cashAndEquivalents === null) return null;
  return totalEquity.amount.plus(totalDebt.amount).minus(cashAndEquivalents.amount);
}

/**
 * S-45 – ROIC: `NOPAT / investedCapital`, ahol `NOPAT = EBIT × (1 − t)` és
 * `investedCapital = totalEquity + totalDebt − cash` a nyitó és záró érték átlaga.
 */
export function roic(inputsData: RoicInputs): CalcResult<Dec> {
  const normalized = inputsData.normalizedTaxRate ?? DEFAULT_NORMALIZED_TAX_RATE;
  const { closing, opening } = inputsData;
  const prepared = prepare(
    'S-45',
    {
      ebit: inputsData.ebit,
      totalEquityClosing: closing.totalEquity,
      totalDebtClosing: closing.totalDebt,
      cashClosing: closing.cashAndEquivalents,
    },
    {
      effectiveTaxRate: inputsData.effectiveTaxRate,
      normalizedTaxRate: normalized,
      totalEquityOpening: opening?.totalEquity,
      totalDebtOpening: opening?.totalDebt,
      cashOpening: opening?.cashAndEquivalents,
    },
  );
  if (!prepared.ok) return prepared.failure;
  const { inputs } = prepared;
  if (normalized.lt(0) || normalized.gte(ONE)) {
    return fail(
      'S-45',
      'INVALID_INPUT',
      'A normalizált adókulcs 0 és 100% között kell legyen.',
      inputs,
    );
  }
  const warnings: CalcWarning[] = [];
  const effective = inputsData.effectiveTaxRate;
  const usable = effective !== null && effective.gte(0) && effective.lte(MAX_PLAUSIBLE_TAX_RATE);
  if (!usable) warnings.push(warning('NORMALIZED_TAX_RATE_USED'));
  const taxRate = usable ? effective : normalized;
  const closingCapital = investedCapital(closing) as Dec;
  const openingCapital = opening === null ? null : investedCapital(opening);
  if (openingCapital === null) warnings.push(warning('ENDING_CAPITAL_USED'));
  const capital =
    openingCapital === null ? closingCapital : closingCapital.plus(openingCapital).div(2);
  const invalid = checkDenominator(
    'S-45',
    inputs,
    capital,
    'investedCapital',
    DENOMINATOR.positiveMeaningful,
  );
  if (invalid) return invalid;
  const nopat = (inputsData.ebit as Money).amount.times(ONE.minus(taxRate));
  return success(
    'S-45',
    nopat.div(capital),
    UNIT_RATIO,
    { ...inputs, ...describeInputs({ taxRateUsed: taxRate }) },
    warnings,
  );
}
