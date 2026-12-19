import {
  type CalcInputs,
  type CalcResult,
  type FormulaId,
  success,
} from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { UNIT_COUNT, UNIT_RATIO } from '@/domain/shared/unit';
import {
  DENOMINATOR,
  describeInputs,
  describeList,
  fail,
  type Failure,
  missingInputFailure,
  moneyRatio,
  ONE,
  prepare,
  WEIGHT_SUM_TOLERANCE,
  ZERO,
} from '../calc-helpers';
import { warning } from '../warnings';

/** E-14 – Egyedi holding súlya az ETF-ben: `holdingMarketValue / fundNetAssets` (vagy a holdings-fájl közölt súlya). */
export function holdingWeight(
  holdingMarketValue: Money | null,
  fundNetAssets: Money | null,
): CalcResult<Dec> {
  if (holdingMarketValue !== null && holdingMarketValue.amount.lt(0)) {
    return fail('E-14', 'INVALID_INPUT', 'A holding piaci értéke nem lehet negatív.', {
      holdingMarketValue: holdingMarketValue.amount.toFixed(),
    });
  }
  return moneyRatio(
    'E-14',
    { name: 'holdingMarketValue', value: holdingMarketValue },
    { name: 'fundNetAssets', value: fundNetAssets },
    DENOMINATOR.positiveOrInvalid,
  );
}

type WeightCheck =
  { ok: true; weights: readonly Dec[]; inputs: CalcInputs } | { ok: false; failure: Failure };

/** Súlylista ellenőrzése: nem üres, nincs hiányzó, nincs negatív elem. Holdings-adat nélkül `MISSING_INPUT`. */
function checkWeights(formulaId: FormulaId, weights: readonly (Dec | null)[]): WeightCheck {
  const inputs = describeInputs(describeList('weight', weights));
  if (weights.length === 0)
    return { ok: false, failure: missingInputFailure(formulaId, inputs, ['weights']) };
  const missing = weights.flatMap((value, index) => (value === null ? [`weight_${index}`] : []));
  if (missing.length > 0)
    return { ok: false, failure: missingInputFailure(formulaId, inputs, missing) };
  const values = weights as readonly Dec[];
  if (values.some((value) => value.lt(0))) {
    return {
      ok: false,
      failure: fail(formulaId, 'INVALID_INPUT', 'A súlyok nem lehetnek negatívak.', inputs),
    };
  }
  return { ok: true, weights: values, inputs };
}

function sumAboveOneWarnings(weights: readonly Dec[]) {
  const total = weights.reduce((sum, value) => sum.plus(value), ZERO);
  return total.gt(ONE.plus(WEIGHT_SUM_TOLERANCE)) ? [warning('WEIGHTS_SUM_ABOVE_ONE')] : [];
}

function largestFirst(values: readonly Dec[]): Dec[] {
  return [...values].sort((a, b) => b.cmp(a));
}

/** E-15 / P-09 – Top N koncentráció: a `n` legnagyobb súly összege (alapértelmezés 10). */
export function topNConcentration(
  weights: readonly (Dec | null)[],
  n = 10,
  formulaId: 'E-15' | 'P-09' = 'E-15',
): CalcResult<Dec> {
  const checked = checkWeights(formulaId, weights);
  if (!checked.ok) return checked.failure;
  if (!Number.isInteger(n) || n < 1) {
    return fail(
      formulaId,
      'INVALID_INPUT',
      'A figyelembe vett elemek száma legalább 1 egész szám.',
      checked.inputs,
    );
  }
  const top = largestFirst(checked.weights).slice(0, n);
  const value = top.reduce((sum, weight) => sum.plus(weight), ZERO);
  return success(
    formulaId,
    value,
    UNIT_RATIO,
    checked.inputs,
    sumAboveOneWarnings(checked.weights),
  );
}

export interface Diversification {
  /** A holdingok (pozíciók) száma. */
  readonly holdingCount: number;
  /** Effektív szám: `1 / Σ w_i²` (a Herfindahl-index inverze). */
  readonly effectiveCount: Dec;
}

/** E-18 / P-09 – Diverzifikáció: darabszám és effektív szám. */
export function diversification(
  weights: readonly (Dec | null)[],
  formulaId: 'E-18' | 'P-09' = 'E-18',
): CalcResult<Diversification> {
  const checked = checkWeights(formulaId, weights);
  if (!checked.ok) return checked.failure;
  const herfindahl = checked.weights.reduce((sum, weight) => sum.plus(weight.pow(2)), ZERO);
  if (herfindahl.isZero()) {
    return fail(
      formulaId,
      'ZERO_DENOMINATOR',
      'Minden súly nulla, az effektív szám nem számolható.',
      checked.inputs,
    );
  }
  return success(
    formulaId,
    { holdingCount: checked.weights.length, effectiveCount: ONE.div(herfindahl) },
    UNIT_COUNT,
    checked.inputs,
    sumAboveOneWarnings(checked.weights),
  );
}

function checkUnitInterval(
  formulaId: FormulaId,
  inputs: CalcInputs,
  values: Readonly<Record<string, Dec>>,
): Failure | null {
  for (const [name, value] of Object.entries(values)) {
    if (value.lt(0) || value.gt(1))
      return fail(
        formulaId,
        'INVALID_INPUT',
        `A(z) ${name} 0 és 1 közötti súly kell legyen.`,
        inputs,
      );
  }
  return null;
}

export interface LookThroughExposure {
  /** `w_etfInPortfolio × w_companyInEtf`. */
  readonly exposure: Dec;
  /** `exposure × r_company`, ha a vállalat hozama meg van adva. */
  readonly returnImpact: Dec | null;
  /** A kitettség összegben, ha a portfólió értéke meg van adva. */
  readonly exposureAmount: Money | null;
}

/** E-16 – Egyedi vállalat hatása (look-through): kitettség, hozamhatás, összeg. */
export function lookThroughExposure(
  etfWeightInPortfolio: Dec | null,
  companyWeightInEtf: Dec | null,
  companyReturn: Dec | null = null,
  portfolioValue: Money | null = null,
): CalcResult<LookThroughExposure> {
  const prepared = prepare(
    'E-16',
    { etfWeightInPortfolio, companyWeightInEtf },
    { companyReturn, portfolioValue },
  );
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkUnitInterval('E-16', inputs, values);
  if (invalid) return invalid;
  if (companyReturn !== null && companyReturn.lt(-1)) {
    return fail('E-16', 'INVALID_INPUT', 'A vállalat hozama nem lehet −100%-nál kisebb.', inputs);
  }
  const exposure = values.etfWeightInPortfolio.times(values.companyWeightInEtf);
  const result: LookThroughExposure = {
    exposure,
    returnImpact: companyReturn === null ? null : exposure.times(companyReturn),
    exposureAmount:
      portfolioValue === null
        ? null
        : money(portfolioValue.amount.times(exposure), portfolioValue.currency),
  };
  return success('E-16', result, UNIT_RATIO, inputs);
}

export interface WeightedHolding {
  readonly weight: Dec | null;
  readonly return: Dec | null;
}

export interface TopNImpact {
  /** `Σ_{top N} w_i × r_i` az ETF szintjén. */
  readonly etfLevel: Dec;
  /** Az ETF-szintű hatás × az ETF portfóliósúlya, ha meg van adva. */
  readonly portfolioLevel: Dec | null;
}

/** E-17 – A top N holding együttes hozamhatása (súly szerint választva). */
export function topNImpact(
  holdings: readonly WeightedHolding[],
  n = 10,
  etfWeightInPortfolio: Dec | null = null,
): CalcResult<TopNImpact> {
  const checked = checkWeights(
    'E-17',
    holdings.map((holding) => holding.weight),
  );
  if (!checked.ok) return checked.failure;
  const inputs = {
    ...checked.inputs,
    ...describeInputs({
      ...describeList(
        'return',
        holdings.map((h) => h.return),
      ),
      etfWeightInPortfolio,
    }),
  };
  const missing = holdings.flatMap((holding, index) =>
    holding.return === null ? [`return_${index}`] : [],
  );
  if (missing.length > 0) return missingInputFailure('E-17', inputs, missing);
  if (!Number.isInteger(n) || n < 1)
    return fail(
      'E-17',
      'INVALID_INPUT',
      'A figyelembe vett elemek száma legalább 1 egész szám.',
      inputs,
    );
  const invalid =
    etfWeightInPortfolio === null
      ? null
      : checkUnitInterval('E-17', inputs, { etfWeightInPortfolio });
  if (invalid) return invalid;
  const top = [...holdings].sort((a, b) => (b.weight as Dec).cmp(a.weight as Dec)).slice(0, n);
  const etfLevel = top.reduce(
    (sum, holding) => sum.plus((holding.weight as Dec).times(holding.return as Dec)),
    ZERO,
  );
  const portfolioLevel =
    etfWeightInPortfolio === null ? null : etfLevel.times(etfWeightInPortfolio);
  return success('E-17', { etfLevel, portfolioLevel }, UNIT_RATIO, inputs);
}

export interface GroupedHolding {
  readonly weight: Dec | null;
  /** Szektor (E-19) vagy ország (E-20); `null` = ismeretlen besorolás. */
  readonly group: string | null;
}

export interface GroupWeight {
  readonly group: string | null;
  readonly weight: Dec;
}

/**
 * E-19 (szektor) / E-20 (ország) – Csoportsúly: az azonos csoportba tartozó holdingok súlyának összege,
 * csökkenő sorrendben. Csak tényleges holdings-adatból; a súlyra nem következtetünk.
 */
export function groupWeights(
  formulaId: 'E-19' | 'E-20',
  holdings: readonly GroupedHolding[],
): CalcResult<GroupWeight[]> {
  const checked = checkWeights(
    formulaId,
    holdings.map((holding) => holding.weight),
  );
  if (!checked.ok) return checked.failure;
  const totals = new Map<string | null, Dec>();
  holdings.forEach((holding, index) => {
    totals.set(holding.group, (totals.get(holding.group) ?? ZERO).plus(checked.weights[index]));
  });
  const grouped = [...totals.entries()]
    .map(([group, weight]) => ({ group, weight }))
    .sort((a, b) => b.weight.cmp(a.weight));
  return success(
    formulaId,
    grouped,
    UNIT_RATIO,
    checked.inputs,
    sumAboveOneWarnings(checked.weights),
  );
}

export interface DrawdownImpact {
  /** `w_etf × DD_etf` (tört). */
  readonly ratio: Dec;
  /** `ratio × portfolioValue`, ha a portfólió értéke meg van adva. */
  readonly amount: Money | null;
}

/** E-27 – Egy ETF visszaesésének hatása a portfólióra: `w_etf × DD_etf` (és összegben). */
export function portfolioImpactOfDrawdown(
  etfWeight: Dec | null,
  etfDrawdown: Dec | null,
  portfolioValue: Money | null = null,
): CalcResult<DrawdownImpact> {
  const prepared = prepare('E-27', { etfWeight, etfDrawdown }, { portfolioValue });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkUnitInterval('E-27', inputs, { etfWeight: values.etfWeight });
  if (invalid) return invalid;
  if (values.etfDrawdown.gt(0) || values.etfDrawdown.lt(-1)) {
    return fail('E-27', 'INVALID_INPUT', 'A visszaesés −100% és 0 közé kell essen.', inputs);
  }
  const ratio = values.etfWeight.times(values.etfDrawdown);
  const amount =
    portfolioValue === null
      ? null
      : money(portfolioValue.amount.times(ratio), portfolioValue.currency);
  return success('E-27', { ratio, amount }, UNIT_RATIO, inputs);
}
