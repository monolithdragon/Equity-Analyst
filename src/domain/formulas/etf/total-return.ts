import { type CalcResult, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { moneyUnit, UNIT_RATIO } from '@/domain/shared/unit';
import {
  checkDenominator,
  checkNonNegative,
  currencyOf,
  DENOMINATOR,
  describeInputs,
  describeList,
  fail,
  missingInputFailure,
  ONE,
  prepare,
  ZERO,
} from '../calc-helpers';

export interface EtfLoss {
  /** `startValue − endValue` (pozitív = veszteség). */
  readonly lossAmount: Money;
  /** `endValue / startValue − 1` (negatív = veszteség). */
  readonly lossPct: Dec;
}

/** E-03 – Veszteség két érték között: összegben és arányban. A kezdőérték pozitív kell legyen. */
export function lossFromPeak(
  startValue: Money | null,
  endValue: Money | null,
): CalcResult<EtfLoss> {
  const prepared = prepare('E-03', { startValue, endValue });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid =
    checkDenominator(
      'E-03',
      inputs,
      values.startValue.amount,
      'startValue',
      DENOMINATOR.positiveValid,
    ) ?? checkNonNegative('E-03', inputs, { endValue: values.endValue.amount });
  if (invalid) return invalid;
  const currency = currencyOf(prepared);
  const lossAmount = money(values.startValue.amount.minus(values.endValue.amount), currency);
  const lossPct = values.endValue.amount.div(values.startValue.amount).minus(ONE);
  return success('E-03', { lossAmount, lossPct }, moneyUnit(currency), inputs);
}

/**
 * E-05 – Szükséges visszaemelkedés: `1 / (1 + lossPct) − 1`. Érvényes: `−1 < lossPct ≤ 0`;
 * teljes veszteség (−1) → `NOT_MEANINGFUL`.
 */
export function recoveryRequired(lossPct: Dec | null): CalcResult<Dec> {
  const prepared = prepare('E-05', { lossPct });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  if (values.lossPct.gt(0) || values.lossPct.lt(-1)) {
    return fail('E-05', 'INVALID_INPUT', 'A veszteség −100% és 0 közé kell essen.', inputs);
  }
  if (values.lossPct.eq(-1)) {
    return fail('E-05', 'NOT_MEANINGFUL', 'Teljes veszteségből nincs visszaemelkedés.', inputs);
  }
  return success('E-05', ONE.div(ONE.plus(values.lossPct)).minus(ONE), UNIT_RATIO, inputs);
}

function priceReturn(
  formulaId: 'E-23' | 'E-24',
  startName: string,
  start: Dec | null,
  endName: string,
  end: Dec | null,
  distributions: Dec,
  extraInputs: Record<string, Dec | null> = {},
): CalcResult<Dec> {
  const prepared = prepare(formulaId, { [startName]: start, [endName]: end }, extraInputs);
  if (!prepared.ok) return prepared.failure;
  const startValue = start as Dec;
  const endValue = end as Dec;
  const invalid =
    checkDenominator(
      formulaId,
      prepared.inputs,
      startValue,
      startName,
      DENOMINATOR.positiveValid,
    ) ?? checkNonNegative(formulaId, prepared.inputs, { [endName]: endValue, distributions });
  if (invalid) return invalid;
  return success(
    formulaId,
    endValue.plus(distributions).div(startValue).minus(ONE),
    UNIT_RATIO,
    prepared.inputs,
  );
}

/** E-23 – Felhalmozó ETF teljes hozama: `NAV_end / NAV_start − 1` (az osztalék az alapban újrabefektetődik). */
export function accumulatingTotalReturn(navStart: Dec | null, navEnd: Dec | null): CalcResult<Dec> {
  return priceReturn('E-23', 'navStart', navStart, 'navEnd', navEnd, ZERO);
}

/** E-24 – Osztalékfizető ETF egyszerű teljes hozama (újrabefektetés nélkül): `(P_end + Σ D) / P_start − 1`. */
export function distributingTotalReturn(
  priceStart: Dec | null,
  priceEnd: Dec | null,
  distributions: readonly (Dec | null)[],
): CalcResult<Dec> {
  const missing = distributions.flatMap((value, index) =>
    value === null ? [`distribution_${index}`] : [],
  );
  if (missing.length > 0) {
    const inputs = describeInputs({
      priceStart,
      priceEnd,
      ...describeList('distribution', distributions),
    });
    return missingInputFailure('E-24', inputs, missing);
  }
  const values = distributions as readonly Dec[];
  const distributionInputs = describeList('distribution', distributions) as Record<
    string,
    Dec | null
  >;
  if (values.some((value) => value.lt(0))) {
    const inputs = describeInputs({ priceStart, priceEnd, ...distributionInputs });
    return fail('E-24', 'INVALID_INPUT', 'Az osztalék nem lehet negatív.', inputs);
  }
  const total = values.reduce((sum, value) => sum.plus(value), ZERO);
  return priceReturn(
    'E-24',
    'priceStart',
    priceStart,
    'priceEnd',
    priceEnd,
    total,
    distributionInputs,
  );
}

export interface PriceWithDistribution {
  readonly price: Dec | null;
  /** Az adott periódusban kifizetett osztalék; ha nem volt, kifejezetten 0 (a hiányzó adat nem 0). */
  readonly distribution: Dec | null;
}

/**
 * E-25 – Teljes hozam újrabefektetéssel: `Π_t (P_t + D_t) / P_{t−1} − 1`.
 * Az első pont csak a kezdőár (az osztaléka nem számít); legalább 2 pont kell.
 */
export function totalReturnReinvested(points: readonly PriceWithDistribution[]): CalcResult<Dec> {
  const inputs = describeInputs({
    ...describeList(
      'price',
      points.map((point) => point.price),
    ),
    ...describeList(
      'distribution',
      points.slice(1).map((point) => point.distribution),
    ),
  });
  const missing = Object.entries(inputs)
    .filter(([, value]) => value === null)
    .map(([key]) => key);
  if (missing.length > 0) return missingInputFailure('E-25', inputs, missing);
  if (points.length < 2)
    return fail('E-25', 'INVALID_INPUT', 'Legalább 2 árfolyampont kell.', inputs);
  const prices = points.map((point) => point.price as Dec);
  const distributions = points.slice(1).map((point) => point.distribution as Dec);
  if (prices.some((price) => price.lte(0)))
    return fail('E-25', 'INVALID_INPUT', 'Minden árnak pozitívnak kell lennie.', inputs);
  if (distributions.some((value) => value.lt(0))) {
    return fail('E-25', 'INVALID_INPUT', 'Az osztalék nem lehet negatív.', inputs);
  }
  const growth = distributions.reduce(
    (product, distribution, index) =>
      product.times(prices[index + 1].plus(distribution).div(prices[index])),
    ONE,
  );
  return success('E-25', growth.minus(ONE), UNIT_RATIO, inputs);
}

/** X-13 – Osztalék hozzájárulása a hozamhoz: `Σ D / P_start`. `P_start ≤ 0` → `INVALID_INPUT`. */
export function dividendReturn(
  priceStart: Dec | null,
  distributions: readonly (Dec | null)[],
): CalcResult<Dec> {
  const inputs = describeInputs({ priceStart, ...describeList('distribution', distributions) });
  const missing = Object.entries(inputs)
    .filter(([, value]) => value === null)
    .map(([key]) => key);
  if (missing.length > 0) return missingInputFailure('X-13', inputs, missing);
  const start = priceStart as Dec;
  const values = distributions as readonly Dec[];
  const invalid = checkDenominator('X-13', inputs, start, 'priceStart', DENOMINATOR.positiveValid);
  if (invalid) return invalid;
  if (values.some((value) => value.lt(0)))
    return fail('X-13', 'INVALID_INPUT', 'Az osztalék nem lehet negatív.', inputs);
  const total = values.reduce((sum, value) => sum.plus(value), ZERO);
  return success('X-13', total.div(start), UNIT_RATIO, inputs);
}
