import { type CalcResult, success } from '@/domain/shared/calc-result';
import { D, type Dec } from '@/domain/shared/decimal';
import { DomainValidationError } from '@/domain/shared/errors';
import type { Money } from '@/domain/shared/money';
import { type IsoDate, isIsoDate } from '@/domain/shared/period';
import { UNIT_RATIO } from '@/domain/shared/unit';
import {
  checkDenominator,
  checkNonNegative,
  DENOMINATOR,
  describeInputs,
  describeList,
  fail,
  missingInputFailure,
  ONE,
  prepare,
  WEIGHT_SUM_TOLERANCE,
} from '../calc-helpers';
import { warning } from '../warnings';
import { daysBetween, yearsBetween } from './cagr';

export interface WeightedComponent {
  readonly weight: Dec | null;
  readonly return: Dec | null;
}

/**
 * S-33 / E-01 – Súlyozott hozam: `Σ w_i × r_i`.
 * A súlyok összege 1 kell legyen (tűrés 1e-6); automatikus normalizálás csak `normalize: true` esetén, figyelmeztetéssel.
 */
export function weightedReturn(
  components: readonly WeightedComponent[],
  options: { readonly normalize?: boolean; readonly formulaId?: 'S-33' | 'E-01' } = {},
): CalcResult<Dec> {
  const formulaId = options.formulaId ?? 'E-01';
  const inputs = describeInputs({
    ...describeList(
      'weight',
      components.map((item) => item.weight),
    ),
    ...describeList(
      'return',
      components.map((item) => item.return),
    ),
  });
  if (components.length === 0) return missingInputFailure(formulaId, inputs, ['components']);
  const missing = Object.entries(inputs)
    .filter(([, value]) => value === null)
    .map(([key]) => key);
  if (missing.length > 0) return missingInputFailure(formulaId, inputs, missing);
  const weights = components.map((item) => item.weight as Dec);
  const returns = components.map((item) => item.return as Dec);
  if (weights.some((weight) => weight.lt(0))) {
    return fail(formulaId, 'INVALID_INPUT', 'A súlyok nem lehetnek negatívak.', inputs);
  }
  if (returns.some((value) => value.lt(-1))) {
    return fail(formulaId, 'INVALID_INPUT', 'Egy hozam sem lehet −100%-nál kisebb.', inputs);
  }
  const weightSum = D.sum(...weights);
  const weighted = D.sum(...weights.map((weight, index) => weight.times(returns[index])));
  if (weightSum.minus(ONE).abs().lte(WEIGHT_SUM_TOLERANCE)) {
    return success(formulaId, weighted, UNIT_RATIO, inputs);
  }
  if (!options.normalize) {
    return fail(
      formulaId,
      'INVALID_INPUT',
      `A súlyok összege (${weightSum.toFixed()}) nem 1.`,
      inputs,
    );
  }
  const zero = checkDenominator(
    formulaId,
    inputs,
    weightSum,
    'súlyok összege',
    DENOMINATOR.positiveOrInvalid,
  );
  if (zero) return zero;
  return success(formulaId, weighted.div(weightSum), UNIT_RATIO, inputs, [
    warning('WEIGHTS_NORMALIZED'),
  ]);
}

/** S-50 / E-11 – Reálhozam (Fisher-egyenlet): `(1 + nominal) / (1 + inflation) − 1`. Érvényes: `inflation > −1`, `nominal ≥ −1`. */
export function realReturn(
  nominalReturn: Dec | null,
  inflation: Dec | null,
  formulaId: 'S-50' | 'E-11' = 'S-50',
): CalcResult<Dec> {
  const prepared = prepare(formulaId, { nominalReturn, inflation });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  if (values.inflation.lte(-1)) {
    return fail(
      formulaId,
      'INVALID_INPUT',
      'Az infláció nem lehet −100% vagy annál kisebb.',
      inputs,
    );
  }
  if (values.nominalReturn.lt(-1)) {
    return fail(
      formulaId,
      'INVALID_INPUT',
      'A nominális hozam nem lehet −100%-nál kisebb.',
      inputs,
    );
  }
  const value = ONE.plus(values.nominalReturn).div(ONE.plus(values.inflation)).minus(ONE);
  return success(formulaId, value, UNIT_RATIO, inputs);
}

export interface ChainedReturns {
  /** Kumulált hozam: `Π (1 + r_i) − 1`. */
  readonly cumulative: Dec;
  /** Évesített hozam: `(1 + R)^(periodsPerYear / count) − 1`. */
  readonly annualized: Dec;
}

/**
 * E-10 – Többéves (láncolt) hozam. `periodsPerYear`: az időszakok száma évente (éves hozamoknál 1, havinál 12).
 */
export function chainReturns(
  returns: readonly (Dec | null)[],
  periodsPerYear: Dec = ONE,
): CalcResult<ChainedReturns> {
  const inputs = describeInputs({ ...describeList('return', returns), periodsPerYear });
  if (returns.length === 0) return missingInputFailure('E-10', inputs, ['returns']);
  const missing = returns.flatMap((value, index) => (value === null ? [`return_${index}`] : []));
  if (missing.length > 0) return missingInputFailure('E-10', inputs, missing);
  const values = returns as readonly Dec[];
  if (values.some((value) => value.lt(-1))) {
    return fail('E-10', 'INVALID_INPUT', 'Egy hozam sem lehet −100%-nál kisebb.', inputs);
  }
  if (periodsPerYear.lte(0)) {
    return fail('E-10', 'INVALID_INPUT', 'Az évenkénti időszakszám pozitív kell legyen.', inputs);
  }
  const growth = values.reduce((product, value) => product.times(ONE.plus(value)), ONE);
  const annualized = growth.pow(periodsPerYear.div(values.length)).minus(ONE);
  return success('E-10', { cumulative: growth.minus(ONE), annualized }, UNIT_RATIO, inputs);
}

/**
 * E-13 – Egyszerű teljes hozam (pénzáramlás nélkül): `(end + distributions − start) / start`.
 * Befizetés/kivét esetén ez félrevezető – ott TWR (P-10) vagy XIRR (P-11) kell.
 */
export function simpleTotalReturn(
  startValue: Money | null,
  endValue: Money | null,
  distributions: Money | null,
): CalcResult<Dec> {
  const prepared = prepare('E-13', { startValue, endValue, distributions });
  if (!prepared.ok) return prepared.failure;
  const { inputs } = prepared;
  const start = prepared.values.startValue.amount;
  const end = prepared.values.endValue.amount;
  const paid = prepared.values.distributions.amount;
  const invalid =
    checkDenominator('E-13', inputs, start, 'startValue', DENOMINATOR.positiveOrInvalid) ??
    checkNonNegative('E-13', inputs, { endValue: end, distributions: paid });
  if (invalid) return invalid;
  const value = end.plus(paid).minus(start).div(start);
  return success('E-13', value, UNIT_RATIO, inputs);
}

export interface PeriodReturn {
  /** Az időszak teljes hozama: `P_end / P_start − 1`. */
  readonly cumulative: Dec;
  /** Évesített hozam (S-34), ha az időszak 1 évnél hosszabb; egyébként `null`. */
  readonly annualized: Dec | null;
}

/**
 * X-11 – Időszaki hozam osztalékkal korrigált záróárakból. Ha `years` meg van adva és 1-nél nagyobb,
 * az évesített hozamot is visszaadja.
 */
export function periodReturn(
  startPrice: Dec | null,
  endPrice: Dec | null,
  years: Dec | null = null,
): CalcResult<PeriodReturn> {
  const prepared = prepare('X-11', { startPrice, endPrice }, { years });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  if (values.startPrice.lte(0))
    return fail('X-11', 'INVALID_INPUT', 'A kezdő ár pozitív kell legyen.', inputs);
  if (values.endPrice.lt(0))
    return fail('X-11', 'INVALID_INPUT', 'A záró ár nem lehet negatív.', inputs);
  if (years !== null && years.lte(0)) {
    return fail('X-11', 'INVALID_INPUT', 'Az évek száma pozitív kell legyen.', inputs);
  }
  const ratio = values.endPrice.div(values.startPrice);
  const annualized = years !== null && years.gt(1) ? ratio.pow(ONE.div(years)).minus(ONE) : null;
  return success('X-11', { cumulative: ratio.minus(ONE), annualized }, UNIT_RATIO, inputs);
}

/** A felületen választható időszakok (1H = 1 hét … 10É = 10 év, YTD = év elejétől). */
export type ReturnRange = '1W' | '1M' | '3M' | '6M' | 'YTD' | '1Y' | '3Y' | '5Y' | '10Y';

const RANGE_MONTHS: Readonly<Record<Exclude<ReturnRange, '1W' | 'YTD'>, number>> = {
  '1M': 1,
  '3M': 3,
  '6M': 6,
  '1Y': 12,
  '3Y': 36,
  '5Y': 60,
  '10Y': 120,
};

/** Az évesítendő (1 évnél hosszabb) időszakok. */
const ANNUALIZED_RANGES: ReadonlySet<ReturnRange> = new Set(['3Y', '5Y', '10Y']);

function formatIsoDate(date: Date): IsoDate {
  return date.toISOString().slice(0, 10);
}

/**
 * Az időszak kezdőnapja a záró naphoz képest. Hónapos visszalépésnél a hónap végére igazít
 * (pl. 2026-03-31 − 1 hónap = 2026-02-28). YTD: az előző év utolsó napja.
 */
export function rangeStartDate(range: ReturnRange, endDate: IsoDate): IsoDate {
  if (!isIsoDate(endDate)) throw new DomainValidationError(`Érvénytelen dátum: "${endDate}"`);
  const [year, month, day] = endDate.split('-').map(Number);
  if (range === 'YTD') return `${year - 1}-12-31`;
  if (range === '1W') return formatIsoDate(new Date(Date.UTC(year, month - 1, day - 7)));
  const targetMonthIndex = month - 1 - RANGE_MONTHS[range];
  const lastDayOfTargetMonth = new Date(Date.UTC(year, targetMonthIndex + 1, 0)).getUTCDate();
  return formatIsoDate(
    new Date(Date.UTC(year, targetMonthIndex, Math.min(day, lastDayOfTargetMonth))),
  );
}

export interface PricePoint {
  readonly date: IsoDate;
  readonly value: Dec;
}

/** Hétköznapok száma a `(from, to]` intervallumban (a kereskedési napok közelítése, ünnepnapok nélkül). */
function weekdaysAfter(from: IsoDate, to: IsoDate, limit: number): number {
  const total = daysBetween(from, to);
  const start = Date.parse(`${from}T00:00:00Z`);
  let count = 0;
  for (let offset = 1; offset <= total && count <= limit; offset += 1) {
    const weekday = new Date(start + offset * 86_400_000).getUTCDay();
    if (weekday !== 0 && weekday !== 6) count += 1;
  }
  return count;
}

/**
 * A kezdőpont kiválasztása egy időrendbe rendezett sorból: az utolsó megfigyelés a céldátumon vagy előtte,
 * legfeljebb `maxTradingDayGap` kereskedési nappal korábban. Ha nincs ilyen, `null` (nincs „legközelebbi” pont).
 */
export function findStartObservation(
  series: readonly PricePoint[],
  targetDate: IsoDate,
  maxTradingDayGap = 5,
): PricePoint | null {
  const candidates = series.filter((point) => point.date <= targetDate);
  const candidate = candidates[candidates.length - 1];
  if (candidate === undefined) return null;
  return weekdaysAfter(candidate.date, targetDate, maxTradingDayGap) <= maxTradingDayGap
    ? candidate
    : null;
}

/** X-11 egy időrendbe rendezett árfolyamsorra és időszakra (a záró pont a sor utolsó eleme). */
export function periodReturnForRange(
  series: readonly PricePoint[],
  range: ReturnRange,
): CalcResult<PeriodReturn> {
  const end = series[series.length - 1];
  if (end === undefined) return missingInputFailure('X-11', {}, ['series']);
  const start = findStartObservation(series, rangeStartDate(range, end.date));
  if (start === null) {
    return missingInputFailure('X-11', describeInputs({ startPrice: null, endPrice: end.value }), [
      'startPrice',
    ]);
  }
  const years = ANNUALIZED_RANGES.has(range) ? yearsBetween(start.date, end.date) : null;
  return periodReturn(start.value, end.value, years);
}
