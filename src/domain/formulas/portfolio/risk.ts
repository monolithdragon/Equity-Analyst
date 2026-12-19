import type { CalcResult } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { ONE } from '../calc-helpers';
import { annualizedVolatility, maxDrawdown } from '../general/statistics';

/** TWR-indexsor az alperiódus-hozamokból (P-10), 1-ről indulva: `[1, 1 + r_1, (1 + r_1)(1 + r_2), …]`. */
export function twrIndexSeries(subperiodReturns: readonly Dec[]): Dec[] {
  const index = [ONE];
  for (const value of subperiodReturns) index.push(index[index.length - 1].times(ONE.plus(value)));
  return index;
}

/**
 * P-12 – Portfólió-drawdown: a TWR-indexsorra számolt maximális visszaesés (E-04), nem a nyers értékre,
 * különben a befizetések elfednék a visszaesést.
 */
export function portfolioMaxDrawdown(twrIndex: readonly (Dec | null)[]): CalcResult<Dec> {
  return maxDrawdown(twrIndex, 'P-12');
}

/** P-13 – Portfóliókockázat: évesített volatilitás (X-12) a TWR-alperiódusok hozamaira. */
export function portfolioVolatility(
  subperiodReturns: readonly (Dec | null)[],
  periodsPerYear: Dec | null,
): CalcResult<Dec> {
  return annualizedVolatility(subperiodReturns, periodsPerYear, 'P-13');
}
