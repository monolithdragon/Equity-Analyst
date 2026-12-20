import {
  currencyMismatchFailure,
  describeInputs,
  fail,
  ZERO,
} from '@/domain/formulas/calc-helpers';
import { warning } from '@/domain/formulas/warnings';
import { type CalcResult, success } from '@/domain/shared/calc-result';
import type { CurrencyCode } from '@/domain/shared/currency';
import { type Money, money } from '@/domain/shared/money';
import { type IsoDate, isIsoDate } from '@/domain/shared/period';
import { moneyPerShareUnit } from '@/domain/shared/unit';

/** Egy osztalékesemény a TTM-összeghez: az ex-date és a részvényenkénti összeg. */
export interface DividendPayment {
  readonly exDate: IsoDate;
  readonly amount: Money;
}

const DAY_MS = 86_400_000;
const TRAILING_DAYS = 365;

function daysBefore(date: IsoDate, days: number): IsoDate {
  return new Date(Date.parse(`${date}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * S-32 bemenete – Az utolsó 12 hónap részvényenkénti osztaléka: azok az események, amelyek ex-date-je
 * `asOf − 365 nap < exDate ≤ asOf`. Ha az időablakban nincs esemény, az összeg 0
 * (`NO_DIVIDENDS_IN_LAST_12_MONTHS` figyelmeztetéssel) – ezt csak akkor szabad hívni, ha az osztaléktörténet
 * ténylegesen le lett kérve (a le nem kért történet hiányzó adat, nem 0). Eltérő pénznemű esemény → `CURRENCY_MISMATCH`.
 */
export function trailingDividendsPerShare(
  payments: readonly DividendPayment[],
  asOf: IsoDate,
  currency: CurrencyCode,
): CalcResult<Money> {
  if (!isIsoDate(asOf)) {
    return fail('S-32', 'INVALID_INPUT', 'Érvénytelen fordulónap.', { asOf });
  }
  const windowStart = daysBefore(asOf, TRAILING_DAYS);
  const inWindow = payments.filter(
    (payment) => payment.exDate > windowStart && payment.exDate <= asOf,
  );
  const inputs = describeInputs(
    Object.fromEntries(inWindow.map((payment) => [payment.exDate, payment.amount])),
  );
  const foreign = inWindow.find((payment) => payment.amount.currency !== currency);
  if (foreign !== undefined) {
    return currencyMismatchFailure('S-32', inputs, [currency, foreign.amount.currency]);
  }
  if (inWindow.some((payment) => payment.amount.amount.lt(0))) {
    return fail('S-32', 'INVALID_INPUT', 'Az osztalék nem lehet negatív.', inputs);
  }
  const total = inWindow.reduce((sum, payment) => sum.plus(payment.amount.amount), ZERO);
  const warnings = inWindow.length === 0 ? [warning('NO_DIVIDENDS_IN_LAST_12_MONTHS')] : [];
  return success('S-32', money(total, currency), moneyPerShareUnit(currency), inputs, warnings);
}
