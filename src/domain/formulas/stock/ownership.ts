import { type CalcResult, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { UNIT_RATIO } from '@/domain/shared/unit';
import { checkDenominator, checkNonNegative, DENOMINATOR, fail, prepare } from '../calc-helpers';

/** S-01 – Tulajdoni arány: `ownedShares / sharesOutstanding` (tört). */
export function ownershipPercentage(
  ownedShares: Dec | null,
  sharesOutstanding: Dec | null,
): CalcResult<Dec> {
  const prepared = prepare('S-01', { ownedShares, sharesOutstanding });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid =
    checkNonNegative('S-01', inputs, { ownedShares: values.ownedShares }) ??
    checkDenominator(
      'S-01',
      inputs,
      values.sharesOutstanding,
      'sharesOutstanding',
      DENOMINATOR.positiveOrInvalid,
    );
  if (invalid) return invalid;
  if (values.ownedShares.gt(values.sharesOutstanding)) {
    return fail(
      'S-01',
      'INVALID_INPUT',
      'A birtokolt darabszám nem lehet több a forgalomban lévőnél.',
      inputs,
    );
  }
  return success('S-01', values.ownedShares.div(values.sharesOutstanding), UNIT_RATIO, inputs);
}
