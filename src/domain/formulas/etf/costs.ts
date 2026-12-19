import { type CalcInputs, type CalcResult, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { moneyUnit, UNIT_RATIO } from '@/domain/shared/unit';
import {
  checkRateAboveMinusOne,
  currencyOf,
  fail,
  type Failure,
  ONE,
  prepare,
} from '../calc-helpers';
import { warning } from '../warnings';

/** A TER érvényes tartománya: 0 ≤ TER < 1 (tört). */
function checkTer(
  formulaId: 'E-06' | 'E-07' | 'E-08',
  inputs: CalcInputs,
  ter: Dec,
): Failure | null {
  return ter.lt(0) || ter.gte(ONE)
    ? fail(formulaId, 'INVALID_INPUT', 'A TER 0 és 100% közötti tört kell legyen.', inputs)
    : null;
}

/**
 * E-06 – A TER éves költsége: `averageInvestedAmount × ter`. A TER az árfolyamba (NAV-ba) folyamatosan
 * beépül, nem külön számlázott díj.
 */
export function terCost(averageInvestedAmount: Money | null, ter: Dec | null): CalcResult<Money> {
  const prepared = prepare('E-06', { averageInvestedAmount, ter });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkTer('E-06', inputs, values.ter);
  if (invalid) return invalid;
  if (values.averageInvestedAmount.amount.lt(0)) {
    return fail('E-06', 'INVALID_INPUT', 'A befektetett összeg nem lehet negatív.', inputs);
  }
  const currency = currencyOf(prepared);
  return success(
    'E-06',
    money(values.averageInvestedAmount.amount.times(values.ter), currency),
    moneyUnit(currency),
    inputs,
  );
}

/**
 * E-07 – TER utáni nettó hozam (becslés indexhozamból): `(1 + grossReturn) × (1 − ter) − 1`.
 * A tényleges ETF-hozam már a TER után értendő – ezt figyelmeztetés jelzi, hogy ne vonjuk le kétszer.
 */
export function netReturnAfterTer(grossReturn: Dec | null, ter: Dec | null): CalcResult<Dec> {
  const prepared = prepare('E-07', { grossReturn, ter });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkTer('E-07', inputs, values.ter);
  if (invalid) return invalid;
  if (values.grossReturn.lt(-1))
    return fail('E-07', 'INVALID_INPUT', 'A bruttó hozam nem lehet −100%-nál kisebb.', inputs);
  const value = ONE.plus(values.grossReturn).times(ONE.minus(values.ter)).minus(ONE);
  return success('E-07', value, UNIT_RATIO, inputs, [warning('TER_ALREADY_IN_ETF_RETURN')]);
}

export interface TerImpact {
  /** `pv × (1 + g)^n` – a TER nélküli végérték. */
  readonly grossValue: Money;
  /** `pv × ((1 + g) × (1 − ter))^n` – a TER utáni végérték. */
  readonly netValue: Money;
  /** A kettő különbsége: a TER hosszú távú költsége. */
  readonly impact: Money;
}

/** E-08 – A TER hosszú távú hatása: `pv × [(1 + g)^n − ((1 + g) × (1 − ter))^n]`. A `g` feltételezés. */
export function longTermTerImpact(
  presentValue: Money | null,
  annualGrowth: Dec | null,
  ter: Dec | null,
  years: Dec | null,
): CalcResult<TerImpact> {
  const prepared = prepare('E-08', { presentValue, annualGrowth, ter, years });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid =
    checkTer('E-08', inputs, values.ter) ??
    checkRateAboveMinusOne('E-08', inputs, { annualGrowth: values.annualGrowth });
  if (invalid) return invalid;
  if (values.years.lt(0))
    return fail('E-08', 'INVALID_INPUT', 'Az évek száma nem lehet negatív.', inputs);
  if (values.presentValue.amount.lt(0))
    return fail('E-08', 'INVALID_INPUT', 'A kezdőérték nem lehet negatív.', inputs);
  const currency = currencyOf(prepared);
  const growthFactor = ONE.plus(values.annualGrowth);
  const gross = values.presentValue.amount.times(growthFactor.pow(values.years));
  const net = values.presentValue.amount.times(
    growthFactor.times(ONE.minus(values.ter)).pow(values.years),
  );
  return success(
    'E-08',
    {
      grossValue: money(gross, currency),
      netValue: money(net, currency),
      impact: money(gross.minus(net), currency),
    },
    moneyUnit(currency),
    inputs,
    [warning('ASSUMPTION_BASED')],
  );
}
