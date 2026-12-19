import { type CalcResult, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { UNIT_RATIO } from '@/domain/shared/unit';
import { fail, ONE, prepare } from '../calc-helpers';
import { warning } from '../warnings';

export interface PeChange {
  /** Teljes változás: `peEnd / peStart − 1`. */
  readonly total: Dec;
  /** Évesített változás: `(peEnd / peStart)^(1/n) − 1`. */
  readonly annualized: Dec;
}

/** S-48 – Az értékeltségváltozás hatása. Mindkét P/E pozitív kell legyen, `years > 0`. */
export function peChangeImpact(
  peStart: Dec | null,
  peEnd: Dec | null,
  years: Dec | null,
): CalcResult<PeChange> {
  const prepared = prepare('S-48', { peStart, peEnd, years });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  if (values.peStart.lte(0) || values.peEnd.lte(0)) {
    return fail(
      'S-48',
      'NOT_MEANINGFUL',
      'Nem pozitív P/E mellett az értékeltségváltozás nem értelmezhető.',
      inputs,
    );
  }
  if (values.years.lte(0))
    return fail('S-48', 'INVALID_INPUT', 'Az évek száma pozitív kell legyen.', inputs);
  const ratio = values.peEnd.div(values.peStart);
  const result = {
    total: ratio.minus(ONE),
    annualized: ratio.pow(ONE.div(values.years)).minus(ONE),
  };
  return success('S-48', result, UNIT_RATIO, inputs, [warning('ASSUMPTION_BASED')]);
}

export interface ExpectedReturnInputs {
  readonly dividendYield: Dec | null;
  /** Éves EPS-növekedés – feltételezés. */
  readonly epsGrowth: Dec | null;
  readonly peStart: Dec | null;
  /** Az időszak végi P/E – feltételezés. */
  readonly peEnd: Dec | null;
  readonly years: Dec | null;
}

export interface ExpectedReturnDecomposition {
  /** `(1 + g) × (1 + c) − 1 + dy` – éves tört. */
  readonly expectedReturn: Dec;
  readonly epsGrowth: Dec;
  /** `c`: az éves értékeltségváltozás (S-48 évesítve). */
  readonly valuationChange: Dec;
  readonly dividendYield: Dec;
}

/**
 * S-47 – Várható hozam felbontása (multiplikatív): `(1 + g) × (1 + c) − 1 + dy`.
 * Mindig feltételezésen alapul (`ASSUMPTION_BASED`).
 */
export function expectedReturnDecomposition(
  inputsData: ExpectedReturnInputs,
): CalcResult<ExpectedReturnDecomposition> {
  const prepared = prepare('S-47', { ...inputsData });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  if (values.dividendYield.lt(0))
    return fail('S-47', 'INVALID_INPUT', 'Az osztalékhozam nem lehet negatív.', inputs);
  if (values.epsGrowth.lte(-1)) {
    return fail('S-47', 'INVALID_INPUT', 'Az EPS-növekedés nem lehet −100% vagy kisebb.', inputs);
  }
  const change = peChangeImpact(values.peStart, values.peEnd, values.years);
  if (!change.ok) return fail('S-47', change.reason, change.messageHu, inputs);
  const valuationChange = change.value.annualized;
  const expectedReturn = ONE.plus(values.epsGrowth)
    .times(ONE.plus(valuationChange))
    .minus(ONE)
    .plus(values.dividendYield);
  return success(
    'S-47',
    {
      expectedReturn,
      epsGrowth: values.epsGrowth,
      valuationChange,
      dividendYield: values.dividendYield,
    },
    UNIT_RATIO,
    inputs,
    [warning('ASSUMPTION_BASED')],
  );
}
