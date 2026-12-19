import { type CalcResult, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { moneyUnit, UNIT_RATIO } from '@/domain/shared/unit';
import { checkRateAboveMinusOne, currencyOf, fail, ONE, prepare } from '../calc-helpers';
import { warning } from '../warnings';

const MONTHS_PER_YEAR = 12;

/** E-26 segéd – Havi ráta éves effektív rátából: `i = (1 + r)^(1/12) − 1`. */
export function monthlyRateFromAnnual(annualEffectiveRate: Dec | null): CalcResult<Dec> {
  const prepared = prepare('E-26', { annualEffectiveRate });
  if (!prepared.ok) return prepared.failure;
  const invalid = checkRateAboveMinusOne('E-26', prepared.inputs, prepared.values);
  if (invalid) return invalid;
  const value = ONE.plus(prepared.values.annualEffectiveRate)
    .pow(ONE.div(MONTHS_PER_YEAR))
    .minus(ONE);
  return success('E-26', value, UNIT_RATIO, prepared.inputs);
}

/** A befizetés időzítése: a hónap végén (`end`, alapértelmezés) vagy elején (`begin`). */
export type PaymentTiming = 'end' | 'begin';

/**
 * E-26 – Rendszeres havi befektetés jövőértéke: időszak végi befizetésnél `PMT × ((1 + i)^n − 1) / i`,
 * időszak elejinél ennek `(1 + i)`-szerese; `i = 0` esetén `PMT × n`. A ráta feltételezés.
 */
export function monthlyInvestmentFutureValue(
  monthlyPayment: Money | null,
  monthlyRate: Dec | null,
  months: Dec | null,
  timing: PaymentTiming = 'end',
): CalcResult<Money> {
  const prepared = prepare('E-26', { monthlyPayment, monthlyRate, months });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkRateAboveMinusOne('E-26', inputs, { monthlyRate: values.monthlyRate });
  if (invalid) return invalid;
  if (!values.months.isInteger() || values.months.lt(0)) {
    return fail(
      'E-26',
      'INVALID_INPUT',
      'A hónapok száma nem negatív egész szám kell legyen.',
      inputs,
    );
  }
  if (values.monthlyPayment.amount.lt(0))
    return fail('E-26', 'INVALID_INPUT', 'A havi befizetés nem lehet negatív.', inputs);
  const payment = values.monthlyPayment.amount;
  const rate = values.monthlyRate;
  const endValue = rate.isZero()
    ? payment.times(values.months)
    : payment.times(ONE.plus(rate).pow(values.months).minus(ONE)).div(rate);
  const value = timing === 'begin' ? endValue.times(ONE.plus(rate)) : endValue;
  const currency = currencyOf(prepared);
  return success('E-26', money(value, currency), moneyUnit(currency), inputs, [
    warning('ASSUMPTION_BASED'),
  ]);
}
