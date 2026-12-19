import { type CalcResult, success } from '@/domain/shared/calc-result';
import { D, type Dec } from '@/domain/shared/decimal';
import { DomainValidationError } from '@/domain/shared/errors';
import { type IsoDate, isIsoDate } from '@/domain/shared/period';
import { UNIT_RATIO } from '@/domain/shared/unit';
import { fail, ONE, prepare } from '../calc-helpers';

const DAYS_PER_YEAR = new D('365.25');
const MS_PER_DAY = 86_400_000;

/**
 * S-34 / E-09 – CAGR (átlagos éves növekedési ráta): `(end / start)^(1 / years) − 1`.
 * Érvényes: `start > 0` (különben `NEGATIVE_BASE`), `end ≥ 0`, `years > 0` (tört év megengedett).
 */
export function cagr(
  startValue: Dec | null,
  endValue: Dec | null,
  years: Dec | null,
  formulaId: 'S-34' | 'E-09' = 'S-34',
): CalcResult<Dec> {
  const prepared = prepare(formulaId, { startValue, endValue, years });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  if (values.startValue.lte(0)) {
    return fail(
      formulaId,
      'NEGATIVE_BASE',
      'Nem pozitív kiinduló értékből a CAGR nem értelmezhető.',
      inputs,
    );
  }
  if (values.endValue.lt(0))
    return fail(formulaId, 'INVALID_INPUT', 'A záró érték nem lehet negatív.', inputs);
  if (values.years.lte(0))
    return fail(formulaId, 'INVALID_INPUT', 'Az évek száma pozitív kell legyen.', inputs);
  const value = values.endValue.div(values.startValue).pow(ONE.div(values.years)).minus(ONE);
  return success(formulaId, value, UNIT_RATIO, inputs);
}

/** Napok száma két ISO-dátum között (a záró nap mínusz a kezdő nap). Érvénytelen dátumnál `DomainValidationError`. */
export function daysBetween(startDate: IsoDate, endDate: IsoDate): number {
  for (const value of [startDate, endDate]) {
    if (!isIsoDate(value)) throw new DomainValidationError(`Érvénytelen dátum: "${value}"`);
  }
  return Math.round(
    (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / MS_PER_DAY,
  );
}

/** Tört évek két dátum között: `napok / 365.25` (S-34 bemenete). */
export function yearsBetween(startDate: IsoDate, endDate: IsoDate): Dec {
  return new D(daysBetween(startDate, endDate)).div(DAYS_PER_YEAR);
}
