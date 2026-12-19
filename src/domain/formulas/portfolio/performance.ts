import { type CalcResult, success } from '@/domain/shared/calc-result';
import { D, type Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { type IsoDate, isIsoDate } from '@/domain/shared/period';
import { moneyUnit, UNIT_RATIO } from '@/domain/shared/unit';
import {
  checkDenominator,
  checkNonNegative,
  commonCurrency,
  currencyMismatchFailure,
  currencyOf,
  DENOMINATOR,
  describeInputs,
  describeList,
  fail,
  missingInputFailure,
  ONE,
  prepare,
  ZERO,
} from '../calc-helpers';
import { daysBetween } from '../general/cagr';

export interface TotalReturnInputs {
  readonly unrealizedGain: Money | null;
  readonly realizedGain: Money | null;
  readonly netDividends: Money | null;
  /** Önálló (nem tranzakcióhoz kötött) díjak, pozitív nagyság; ha nem volt, kifejezetten 0. */
  readonly standaloneFees: Money | null;
  /** `Σ vételi kiáramlás` (P-04). */
  readonly totalBuyOutflow: Money | null;
}

export interface TotalReturn {
  /** `unrealized + realized + netDividends − standaloneFees`. */
  readonly totalGain: Money;
  /** `totalGain / Σ vételi kiáramlás`. */
  readonly totalReturnPct: Dec;
}

/** P-05 – Egyszerű teljes hozam összegben és a vételi kiáramláshoz viszonyítva. */
export function simpleTotalReturn(inputsData: TotalReturnInputs): CalcResult<TotalReturn> {
  const prepared = prepare('P-05', { ...inputsData });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid =
    checkNonNegative('P-05', inputs, { standaloneFees: values.standaloneFees.amount }) ??
    checkDenominator(
      'P-05',
      inputs,
      values.totalBuyOutflow.amount,
      'totalBuyOutflow',
      DENOMINATOR.positiveOrInvalid,
    );
  if (invalid) return invalid;
  const currency = currencyOf(prepared);
  const gain = values.unrealizedGain.amount
    .plus(values.realizedGain.amount)
    .plus(values.netDividends.amount)
    .minus(values.standaloneFees.amount);
  return success(
    'P-05',
    { totalGain: money(gain, currency), totalReturnPct: gain.div(values.totalBuyOutflow.amount) },
    moneyUnit(currency),
    inputs,
  );
}

/** A forrásadó: tényleges összeg vagy kulcs × bruttó. */
export type WithholdingTax =
  | { readonly kind: 'amount'; readonly amount: Money }
  | { readonly kind: 'rate'; readonly rate: Dec };

/** P-06 – Nettó osztalék: `grossDividend − withholdingTax`. Ha nem volt forrásadó, kifejezetten 0 (kulcs vagy összeg). */
export function netDividend(
  grossDividend: Money | null,
  withholding: WithholdingTax | null,
): CalcResult<Money> {
  const withholdingInput =
    withholding === null
      ? null
      : withholding.kind === 'amount'
        ? withholding.amount
        : withholding.rate;
  const prepared = prepare('P-06', { grossDividend, withholding: withholdingInput });
  if (!prepared.ok) return prepared.failure;
  const { inputs } = prepared;
  const gross = (grossDividend as Money).amount;
  if (gross.lt(0))
    return fail('P-06', 'INVALID_INPUT', 'A bruttó osztalék nem lehet negatív.', inputs);
  const tax = withholding as WithholdingTax;
  if (tax.kind === 'rate' && (tax.rate.lt(0) || tax.rate.gt(1))) {
    return fail(
      'P-06',
      'INVALID_INPUT',
      'A forrásadó kulcsa 0 és 100% között kell legyen.',
      inputs,
    );
  }
  const taxAmount = tax.kind === 'rate' ? gross.times(tax.rate) : tax.amount.amount;
  if (taxAmount.lt(0) || taxAmount.gt(gross)) {
    return fail(
      'P-06',
      'INVALID_INPUT',
      'A forrásadó 0 és a bruttó osztalék közé kell essen.',
      inputs,
    );
  }
  const currency = currencyOf(prepared);
  return success('P-06', money(gross.minus(taxAmount), currency), moneyUnit(currency), inputs);
}

export interface HoldingPriceChange {
  readonly quantity: Dec | null;
  /** Aktuális ár alapdevizában. */
  readonly price: Money | null;
  /** Előző napi záróár alapdevizában. */
  readonly previousClose: Money | null;
}

export interface DailyChange {
  readonly change: Money;
  readonly changePct: Dec;
}

/**
 * P-07 – A portfólió napi változása: `Δ = Σ q_i × (P_t − P_{t−1})`, `Δ% = Δ / Σ q_i × P_{t−1}` (alapdevizában).
 * A devizahatás külön sorban jelenik meg (Phase 11); itt minden ár már alapdevizában érkezik.
 */
export function dailyChange(holdings: readonly HoldingPriceChange[]): CalcResult<DailyChange> {
  const inputs = describeInputs({
    ...describeList(
      'quantity',
      holdings.map((holding) => holding.quantity),
    ),
    ...describeList(
      'price',
      holdings.map((holding) => holding.price),
    ),
    ...describeList(
      'previousClose',
      holdings.map((holding) => holding.previousClose),
    ),
  });
  if (holdings.length === 0) return missingInputFailure('P-07', inputs, ['holdings']);
  const missing = Object.entries(inputs)
    .filter(([, value]) => value === null)
    .map(([key]) => key);
  if (missing.length > 0) return missingInputFailure('P-07', inputs, missing);
  const prices = holdings.flatMap((holding) => [
    holding.price as Money,
    holding.previousClose as Money,
  ]);
  const currency = commonCurrency(prices);
  if (!currency.ok) return currencyMismatchFailure('P-07', inputs, currency.currencies);
  if (
    holdings.some((holding) => (holding.quantity as Dec).lt(0)) ||
    prices.some((price) => price.amount.lt(0))
  ) {
    return fail('P-07', 'INVALID_INPUT', 'A darabszám és az ár nem lehet negatív.', inputs);
  }
  let change = ZERO;
  let previousValue = ZERO;
  for (const holding of holdings) {
    const quantity = holding.quantity as Dec;
    change = change.plus(
      quantity.times(
        (holding.price as Money).amount.minus((holding.previousClose as Money).amount),
      ),
    );
    previousValue = previousValue.plus(quantity.times((holding.previousClose as Money).amount));
  }
  const invalid = checkDenominator(
    'P-07',
    inputs,
    previousValue,
    'előző napi érték',
    DENOMINATOR.positiveOrInvalid,
  );
  if (invalid) return invalid;
  const code = prices[0].currency;
  return success(
    'P-07',
    { change: money(change, code), changePct: change.div(previousValue) },
    moneyUnit(code),
    inputs,
  );
}

export interface TwrSubperiod {
  readonly startValue: Money | null;
  /** Az alperiódus elején történt befizetés (+) vagy kivét (−); ha nem volt, kifejezetten 0. */
  readonly cashFlow: Money | null;
  readonly endValue: Money | null;
}

export interface TimeWeightedReturn {
  /** `Π (1 + r_k) − 1`. */
  readonly twr: Dec;
  /** `r_k = V_end / (V_start + CF) − 1` alperiódusonként. */
  readonly subperiodReturns: readonly Dec[];
}

/** P-10 – Idősúlyozott hozam (pénzáramlással korrigált); a pénzáramlás az alperiódus elején történik. */
export function timeWeightedReturn(
  subperiods: readonly TwrSubperiod[],
): CalcResult<TimeWeightedReturn> {
  const inputs = describeInputs({
    ...describeList(
      'startValue',
      subperiods.map((item) => item.startValue),
    ),
    ...describeList(
      'cashFlow',
      subperiods.map((item) => item.cashFlow),
    ),
    ...describeList(
      'endValue',
      subperiods.map((item) => item.endValue),
    ),
  });
  if (subperiods.length === 0) return missingInputFailure('P-10', inputs, ['subperiods']);
  const missing = Object.entries(inputs)
    .filter(([, value]) => value === null)
    .map(([key]) => key);
  if (missing.length > 0) return missingInputFailure('P-10', inputs, missing);
  const amounts = subperiods.flatMap(
    (item) => [item.startValue, item.cashFlow, item.endValue] as Money[],
  );
  const currency = commonCurrency(amounts);
  if (!currency.ok) return currencyMismatchFailure('P-10', inputs, currency.currencies);
  const subperiodReturns: Dec[] = [];
  for (const item of subperiods) {
    const invested = (item.startValue as Money).amount.plus((item.cashFlow as Money).amount);
    const end = (item.endValue as Money).amount;
    if (invested.lte(0) || end.lt(0) || (item.startValue as Money).amount.lt(0)) {
      return fail(
        'P-10',
        'INVALID_INPUT',
        'Az alperiódus induló értéke (a pénzáramlással) pozitív, a záró érték nem negatív kell legyen.',
        inputs,
      );
    }
    subperiodReturns.push(end.div(invested).minus(ONE));
  }
  const growth = subperiodReturns.reduce((product, value) => product.times(ONE.plus(value)), ONE);
  return success('P-10', { twr: growth.minus(ONE), subperiodReturns }, UNIT_RATIO, inputs);
}

export interface DatedCashFlow {
  readonly date: IsoDate;
  /** Befizetés / vétel negatív, kivét / eladás / záró érték pozitív. */
  readonly amount: Money;
}

export interface XirrOptions {
  /** Newton-kezdőérték (alapértelmezés 0.1). */
  readonly guess?: Dec;
  /** A Newton-lépések felső határa (alapértelmezés 100); 0 esetén rögtön a felezés jön. */
  readonly maxNewtonIterations?: number;
}

const XIRR_TOLERANCE = new D('1e-10');
const XIRR_LOWER_BOUND = new D('-0.9999');
const XIRR_UPPER_BOUND = new D('10');
const XIRR_DIVERGENCE_LIMIT = new D('1000000');
const MAX_BISECTION_STEPS = 400;
const DAYS_PER_YEAR = 365;

interface TimedFlow {
  readonly years: Dec;
  readonly amount: Dec;
}

/** `f(x) = Σ CF_i / (1 + x)^(t_i)` és a deriváltja. */
function npvWithDerivative(
  flows: readonly TimedFlow[],
  rate: Dec,
): { value: Dec; derivative: Dec } {
  const base = ONE.plus(rate);
  const lnBase = base.ln();
  let value = ZERO;
  let derivative = ZERO;
  for (const flow of flows) {
    const discounted = flow.amount.times(flow.years.neg().times(lnBase).exp());
    value = value.plus(discounted);
    derivative = derivative.minus(flow.years.times(discounted).div(base));
  }
  return { value, derivative };
}

function newton(flows: readonly TimedFlow[], guess: Dec, maxIterations: number): Dec | null {
  let rate = guess;
  for (let step = 0; step < maxIterations; step += 1) {
    const { value, derivative } = npvWithDerivative(flows, rate);
    if (value.abs().lt(XIRR_TOLERANCE)) return rate;
    if (derivative.isZero()) return null;
    const next = rate.minus(value.div(derivative));
    if (!next.isFinite() || next.lte(-1) || next.abs().gt(XIRR_DIVERGENCE_LIMIT)) return null;
    rate = next;
  }
  return null;
}

function bisection(flows: readonly TimedFlow[]): Dec | null {
  let low = XIRR_LOWER_BOUND;
  let high = XIRR_UPPER_BOUND;
  let lowValue = npvWithDerivative(flows, low).value;
  const highValue = npvWithDerivative(flows, high).value;
  if (lowValue.isZero()) return low;
  if (highValue.isZero()) return high;
  if (lowValue.isNegative() === highValue.isNegative()) return null;
  for (let step = 0; step < MAX_BISECTION_STEPS; step += 1) {
    const middle = low.plus(high).div(2);
    const middleValue = npvWithDerivative(flows, middle).value;
    if (middleValue.abs().lt(XIRR_TOLERANCE)) return middle;
    if (middleValue.isNegative() === lowValue.isNegative()) {
      low = middle;
      lowValue = middleValue;
    } else {
      high = middle;
    }
  }
  return null;
}

/**
 * P-11 – Pénzsúlyozott hozam (XIRR): `Σ CF_i / (1 + x)^((d_i − d_0) / 365) = 0` megoldása.
 * Newton–Raphson (kezdőérték 0.1, legfeljebb 100 lépés, |f| < 1e-10), sikertelenségnél felezés a [−0.9999, 10]
 * intervallumon. Előjelváltás nélkül `INVALID_INPUT`; konvergencia nélkül `NO_CONVERGENCE`.
 */
export function xirr(
  cashFlows: readonly DatedCashFlow[],
  options: XirrOptions = {},
): CalcResult<Dec> {
  const inputs = describeInputs(
    describeList(
      'cashFlow',
      cashFlows.map((flow) => flow.amount),
    ),
  );
  if (cashFlows.length < 2)
    return fail('P-11', 'INVALID_INPUT', 'Az XIRR-hez legalább 2 pénzáram kell.', inputs);
  const currency = commonCurrency(cashFlows.map((flow) => flow.amount));
  if (!currency.ok) return currencyMismatchFailure('P-11', inputs, currency.currencies);
  const invalidDate = cashFlows.find((flow) => !isIsoDate(flow.date));
  if (invalidDate)
    return fail('P-11', 'INVALID_INPUT', `Érvénytelen dátum: ${invalidDate.date}.`, inputs);
  const hasNegative = cashFlows.some((flow) => flow.amount.amount.lt(0));
  const hasPositive = cashFlows.some((flow) => flow.amount.amount.gt(0));
  if (!hasNegative || !hasPositive) {
    return fail(
      'P-11',
      'INVALID_INPUT',
      'A pénzáramok között kell negatív és pozitív is (előjelváltás).',
      inputs,
    );
  }
  const firstDate = cashFlows
    .map((flow) => flow.date)
    .reduce((min, date) => (date < min ? date : min));
  const flows = cashFlows.map((flow) => ({
    years: new D(daysBetween(firstDate, flow.date)).div(DAYS_PER_YEAR),
    amount: flow.amount.amount,
  }));
  const rate =
    newton(flows, options.guess ?? new D('0.1'), options.maxNewtonIterations ?? 100) ??
    bisection(flows);
  if (rate === null) {
    return fail(
      'P-11',
      'NO_CONVERGENCE',
      'Az XIRR számítása nem konvergált – a hozam nem határozható meg.',
      inputs,
    );
  }
  return success('P-11', rate, UNIT_RATIO, inputs);
}
