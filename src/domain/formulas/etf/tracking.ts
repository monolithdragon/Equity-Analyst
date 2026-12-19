import { type CalcResult, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { UNIT_RATIO } from '@/domain/shared/unit';
import { describeInputs, describeList, fail, missingInputFailure, prepare } from '../calc-helpers';
import { MIN_PERIODS_FOR_VOLATILITY, sampleStandardDeviation } from '../general/statistics';

/**
 * E-21 – Tracking Difference: `r_etf − r_benchmark` egy időszakra. Nem azonos a TER-rel: tartalmazza a TER-t,
 * a kölcsönzési bevételt, az adózást és a replikációs eltérést is.
 */
export function trackingDifference(
  etfReturn: Dec | null,
  benchmarkReturn: Dec | null,
): CalcResult<Dec> {
  const prepared = prepare('E-21', { etfReturn, benchmarkReturn });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  if (values.etfReturn.lt(-1) || values.benchmarkReturn.lt(-1)) {
    return fail('E-21', 'INVALID_INPUT', 'A hozam nem lehet −100%-nál kisebb.', inputs);
  }
  return success('E-21', values.etfReturn.minus(values.benchmarkReturn), UNIT_RATIO, inputs);
}

/**
 * E-22 – Tracking Error: `stdev_sample(r_etf,t − r_bench,t) × √k` (havi k = 12, napi k = 252).
 * Legalább 3 periódus kell; a két sor azonos hosszúságú és ugyanazokra a periódusokra vonatkozik.
 */
export function trackingError(
  etfReturns: readonly (Dec | null)[],
  benchmarkReturns: readonly (Dec | null)[],
  periodsPerYear: Dec | null,
): CalcResult<Dec> {
  const inputs = describeInputs({
    ...describeList('etf', etfReturns),
    ...describeList('benchmark', benchmarkReturns),
    periodsPerYear,
  });
  const missing = Object.entries(inputs)
    .filter(([, value]) => value === null)
    .map(([key]) => key);
  if (missing.length > 0) return missingInputFailure('E-22', inputs, missing);
  if (etfReturns.length !== benchmarkReturns.length) {
    return fail(
      'E-22',
      'PERIOD_MISMATCH',
      'Az ETF és a benchmark hozamsora eltérő hosszúságú.',
      inputs,
    );
  }
  if (etfReturns.length < MIN_PERIODS_FOR_VOLATILITY) {
    return fail('E-22', 'INVALID_INPUT', 'A tracking errorhoz legalább 3 periódus kell.', inputs);
  }
  const k = periodsPerYear as Dec;
  if (k.lte(0))
    return fail('E-22', 'INVALID_INPUT', 'Az évenkénti periódusszám pozitív kell legyen.', inputs);
  const differences = etfReturns.map((value, index) =>
    (value as Dec).minus(benchmarkReturns[index] as Dec),
  );
  return success('E-22', sampleStandardDeviation(differences).times(k.sqrt()), UNIT_RATIO, inputs);
}
