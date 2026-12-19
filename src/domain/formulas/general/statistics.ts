import { type CalcResult, success } from '@/domain/shared/calc-result';
import { D, type Dec } from '@/domain/shared/decimal';
import { UNIT_RATIO } from '@/domain/shared/unit';
import { describeInputs, describeList, fail, missingInputFailure } from '../calc-helpers';

/** Számtani átlag; üres listára nem hívható. */
export function mean(values: readonly Dec[]): Dec {
  return D.sum(...values).div(values.length);
}

/** Mintabeli szórás (`n − 1` nevezővel); legalább 2 elem kell. */
export function sampleStandardDeviation(values: readonly Dec[]): Dec {
  if (values.length < 2) throw new RangeError('A mintabeli szóráshoz legalább 2 érték kell.');
  const average = mean(values);
  const squares = values.map((value) => value.minus(average).pow(2));
  return D.sum(...squares)
    .div(values.length - 1)
    .sqrt();
}

/** A legalább 3 periódust igénylő statisztikák közös minimuma (X-12, E-22). */
export const MIN_PERIODS_FOR_VOLATILITY = 3;

/**
 * X-12 / P-13 – Évesített volatilitás: `stdev_sample(r_t) × √k`, ahol `k` a periódusok száma évente
 * (havi 12, napi 252). Legalább 3 periódus kell.
 */
export function annualizedVolatility(
  periodReturns: readonly (Dec | null)[],
  periodsPerYear: Dec | null,
  formulaId: 'X-12' | 'P-13' = 'X-12',
): CalcResult<Dec> {
  const inputs = describeInputs({ ...describeList('return', periodReturns), periodsPerYear });
  const missing = Object.entries(inputs)
    .filter(([, value]) => value === null)
    .map(([key]) => key);
  if (missing.length > 0) return missingInputFailure(formulaId, inputs, missing);
  if (periodReturns.length < MIN_PERIODS_FOR_VOLATILITY) {
    return fail(
      formulaId,
      'INVALID_INPUT',
      'A volatilitáshoz legalább 3 periódus hozama kell.',
      inputs,
    );
  }
  const k = periodsPerYear as Dec;
  if (k.lte(0))
    return fail(
      formulaId,
      'INVALID_INPUT',
      'Az évenkénti periódusszám pozitív kell legyen.',
      inputs,
    );
  const value = sampleStandardDeviation(periodReturns as readonly Dec[]).times(k.sqrt());
  return success(formulaId, value, UNIT_RATIO, inputs);
}

/**
 * E-04 / P-12 – Drawdown-sor: `DD_t = P_t / max_{s≤t} P_s − 1`. Időrendbe rendezett, pozitív érték- vagy
 * indexsor kell (legalább 2 pont). P-12-nél a TWR-indexsort kell átadni, nem a nyers portfólióértéket.
 */
export function drawdownSeries(
  values: readonly (Dec | null)[],
  formulaId: 'E-04' | 'P-12' = 'E-04',
): CalcResult<Dec[]> {
  const inputs = describeInputs(describeList('value', values));
  const missing = values.flatMap((value, index) => (value === null ? [`value_${index}`] : []));
  if (missing.length > 0) return missingInputFailure(formulaId, inputs, missing);
  if (values.length < 2)
    return fail(formulaId, 'INVALID_INPUT', 'A drawdownhoz legalább 2 pont kell.', inputs);
  const series = values as readonly Dec[];
  if (series.some((value) => value.lte(0))) {
    return fail(
      formulaId,
      'INVALID_INPUT',
      'Az érték- vagy indexsor minden eleme pozitív kell legyen.',
      inputs,
    );
  }
  let peak = series[0];
  const drawdowns = series.map((value) => {
    peak = D.max(peak, value);
    return value.div(peak).minus(1);
  });
  return success(formulaId, drawdowns, UNIT_RATIO, inputs);
}

/** E-04 / P-12 – Maximális visszaesés: `MDD = min_t DD_t` (0 vagy negatív tört). */
export function maxDrawdown(
  values: readonly (Dec | null)[],
  formulaId: 'E-04' | 'P-12' = 'E-04',
): CalcResult<Dec> {
  const series = drawdownSeries(values, formulaId);
  if (!series.ok) return series;
  return success(formulaId, D.min(...series.value), UNIT_RATIO, series.inputs);
}
