import { type CalcResult, type CalcWarning, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { moneyPerShareUnit, moneyUnit, UNIT_MULTIPLE, UNIT_RATIO } from '@/domain/shared/unit';
import {
  checkDenominator,
  checkNonNegative,
  currencyOf,
  DENOMINATOR,
  fail,
  moneyRatio,
  prepare,
  ZERO,
} from '../calc-helpers';
import { warning } from '../warnings';

/** Az érték alapja: tényleges (TTM / utolsó év) vagy előrejelzett. Az előrejelzés `ESTIMATE_BASED` figyelmeztetést kap. */
export type ValueBasis = 'actual' | 'forecast';

function estimateWarnings(basis: ValueBasis): CalcWarning[] {
  return basis === 'forecast' ? [warning('ESTIMATE_BASED')] : [];
}

/** Ár-alapú szorzó: az ár nem lehet negatív; a nevezőt a szabály szerint ellenőrizzük. */
function priceMultiple(
  formulaId: 'S-12' | 'X-06',
  price: Money | null,
  earningsPerShare: Money | null,
  epsName: string,
  warnings: readonly CalcWarning[],
): CalcResult<Dec> {
  if (price !== null && price.amount.lt(0)) {
    return fail(formulaId, 'INVALID_INPUT', 'Az ár nem lehet negatív.', {
      price: price.amount.toFixed(),
    });
  }
  if (earningsPerShare !== null && earningsPerShare.amount.lt(0)) {
    return fail(formulaId, 'NOT_MEANINGFUL', 'Nem értelmezhető – negatív EPS.', {
      price: price?.amount.toFixed() ?? null,
      [epsName]: earningsPerShare.amount.toFixed(),
    });
  }
  return moneyRatio(
    formulaId,
    { name: 'price', value: price },
    { name: epsName, value: earningsPerShare },
    formulaId === 'S-12' ? DENOMINATOR.positiveOrNotMeaningful : DENOMINATOR.positiveMeaningful,
    UNIT_MULTIPLE,
    warnings,
  );
}

/**
 * S-12 – P/E: `price / eps` (alapértelmezés: TTM hígított EPS). `eps = 0` → `ZERO_DENOMINATOR`,
 * `eps < 0` → `NOT_MEANINGFUL` – negatív EPS mellett soha nincs „normál” P/E.
 */
export function priceToEarnings(
  price: Money | null,
  earningsPerShare: Money | null,
): CalcResult<Dec> {
  return priceMultiple('S-12', price, earningsPerShare, 'eps', []);
}

/** X-06 – Forward P/E: `price / forwardEps`; mindig becslés-jelöléssel. `forwardEps ≤ 0` → `NOT_MEANINGFUL`. */
export function forwardPriceToEarnings(
  price: Money | null,
  forwardEps: Money | null,
): CalcResult<Dec> {
  return priceMultiple('X-06', price, forwardEps, 'forwardEps', [warning('ESTIMATE_BASED')]);
}

/** S-13 – P/E alapú ár: `targetPe × eps`. `eps ≤ 0` → `NOT_MEANINGFUL`; `targetPe ≤ 0` → `INVALID_INPUT`. */
export function priceFromPe(
  targetPe: Dec | null,
  earningsPerShare: Money | null,
  epsBasis: ValueBasis,
): CalcResult<Money> {
  const prepared = prepare('S-13', { targetPe, eps: earningsPerShare });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  if (values.targetPe.lte(0))
    return fail('S-13', 'INVALID_INPUT', 'A cél P/E pozitív kell legyen.', inputs);
  if (values.eps.amount.lte(0)) {
    return fail(
      'S-13',
      'NOT_MEANINGFUL',
      'Nem pozitív EPS mellett a P/E alapú ár nem értelmezhető.',
      inputs,
    );
  }
  const currency = currencyOf(prepared);
  const value = values.targetPe.times(values.eps.amount);
  return success(
    'S-13',
    money(value, currency),
    moneyPerShareUnit(currency),
    inputs,
    estimateWarnings(epsBasis),
  );
}

/**
 * S-14 – PEG: `pe / (epsGrowthRate × 100)`; a növekedés százalékpontban. A növekedés forrását jelölni kell
 * (`growthBasis`). Nem pozitív P/E vagy növekedés → `NOT_MEANINGFUL`.
 */
export function peg(
  pe: Dec | null,
  epsGrowthRate: Dec | null,
  growthBasis: ValueBasis,
): CalcResult<Dec> {
  const prepared = prepare('S-14', { pe, epsGrowthRate });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  if (values.pe.lte(0))
    return fail(
      'S-14',
      'NOT_MEANINGFUL',
      'Nem pozitív P/E mellett a PEG nem értelmezhető.',
      inputs,
    );
  if (values.epsGrowthRate.lte(0)) {
    return fail(
      'S-14',
      'NOT_MEANINGFUL',
      'Nem pozitív növekedés mellett a PEG nem értelmezhető.',
      inputs,
    );
  }
  const value = values.pe.div(values.epsGrowthRate.times(100));
  return success('S-14', value, UNIT_MULTIPLE, inputs, estimateWarnings(growthBasis));
}

/**
 * S-15 – Piaci kapitalizáció: `price × sharesOutstanding` (forgalomban lévő részvények, nem float, nem súlyozott átlag).
 * GBX-ben jegyzett árat előbb GBP-re kell váltani (P-14).
 */
export function marketCap(price: Money | null, sharesOutstanding: Dec | null): CalcResult<Money> {
  const prepared = prepare('S-15', { price, sharesOutstanding });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const invalid = checkNonNegative('S-15', inputs, {
    price: values.price.amount,
    sharesOutstanding: values.sharesOutstanding,
  });
  if (invalid) return invalid;
  const currency = currencyOf(prepared);
  return success(
    'S-15',
    money(values.price.amount.times(values.sharesOutstanding), currency),
    moneyUnit(currency),
    inputs,
  );
}

/** S-29 – FCF-hozam: `fcf / marketCap`. A negatív FCF negatív hozamot ad; `marketCap ≤ 0` hiba. */
export function fcfYield(
  freeCashFlow: Money | null,
  marketCapitalization: Money | null,
): CalcResult<Dec> {
  return moneyRatio(
    'S-29',
    { name: 'fcf', value: freeCashFlow },
    { name: 'marketCap', value: marketCapitalization },
    DENOMINATOR.positiveOrInvalid,
  );
}

export interface EnterpriseValueInputs {
  readonly marketCap: Money | null;
  readonly totalDebt: Money | null;
  readonly cashAndEquivalents: Money | null;
  /** `null`: a forrás nem közölte → 0 + `ASSUMED_ZERO` figyelmeztetés. */
  readonly preferredEquity: Money | null;
  readonly minorityInterest: Money | null;
}

/** S-30 – Vállalatérték: `marketCap + totalDebt + preferredEquity + minorityInterest − cash`. */
export function enterpriseValue(inputsData: EnterpriseValueInputs): CalcResult<Money> {
  const {
    marketCap: cap,
    totalDebt,
    cashAndEquivalents,
    preferredEquity,
    minorityInterest,
  } = inputsData;
  const prepared = prepare(
    'S-30',
    { marketCap: cap, totalDebt, cashAndEquivalents },
    { preferredEquity, minorityInterest },
  );
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const preferred = preferredEquity?.amount ?? ZERO;
  const minority = minorityInterest?.amount ?? ZERO;
  const invalid = checkNonNegative('S-30', inputs, {
    marketCap: values.marketCap.amount,
    totalDebt: values.totalDebt.amount,
    cashAndEquivalents: values.cashAndEquivalents.amount,
    preferredEquity: preferred,
    minorityInterest: minority,
  });
  if (invalid) return invalid;
  const currency = currencyOf(prepared);
  const value = values.marketCap.amount
    .plus(values.totalDebt.amount)
    .plus(preferred)
    .plus(minority)
    .minus(values.cashAndEquivalents.amount);
  const warnings =
    preferredEquity === null || minorityInterest === null ? [warning('ASSUMED_ZERO')] : [];
  return success('S-30', money(value, currency), moneyUnit(currency), inputs, warnings);
}

/** S-31 – P/FCF: `marketCap / fcf`. `fcf ≤ 0` → `NOT_MEANINGFUL`. */
export function priceToFcf(
  marketCapitalization: Money | null,
  freeCashFlow: Money | null,
): CalcResult<Dec> {
  return capMultiple('S-31', marketCapitalization, 'fcf', freeCashFlow);
}

/**
 * S-32 – Osztalékhozam: `annualDividendPerShare / price`. TTM: az utolsó 12 hónap ex-date szerinti osztalékai;
 * a „forward” változat becslés-jelölést kap. Az osztalék pénzneme eltérhet a kereskedésitől → átváltás kell.
 */
export function dividendYield(
  annualDividendPerShare: Money | null,
  price: Money | null,
  basis: ValueBasis = 'actual',
): CalcResult<Dec> {
  if (annualDividendPerShare !== null && annualDividendPerShare.amount.lt(0)) {
    return fail('S-32', 'INVALID_INPUT', 'Az osztalék nem lehet negatív.', {
      annualDividendPerShare: annualDividendPerShare.amount.toFixed(),
    });
  }
  return moneyRatio(
    'S-32',
    { name: 'annualDividendPerShare', value: annualDividendPerShare },
    { name: 'price', value: price },
    DENOMINATOR.positiveOrInvalid,
    UNIT_RATIO,
    estimateWarnings(basis),
  );
}

/** Piaci kapitalizáció alapú szorzó: a kapitalizáció nem lehet negatív, a nevező ≤ 0 → `NOT_MEANINGFUL`. */
function capMultiple(
  formulaId: 'S-31' | 'X-03' | 'X-04',
  marketCapitalization: Money | null,
  denominatorName: string,
  denominator: Money | null,
): CalcResult<Dec> {
  if (marketCapitalization !== null && marketCapitalization.amount.lt(0)) {
    return fail(formulaId, 'INVALID_INPUT', 'A piaci kapitalizáció nem lehet negatív.', {
      marketCap: marketCapitalization.amount.toFixed(),
    });
  }
  return moneyRatio(
    formulaId,
    { name: 'marketCap', value: marketCapitalization },
    { name: denominatorName, value: denominator },
    DENOMINATOR.positiveMeaningful,
    UNIT_MULTIPLE,
  );
}

/** X-03 – P/S: `marketCap / revenueTTM`. `revenue ≤ 0` → `NOT_MEANINGFUL`. */
export function priceToSales(
  marketCapitalization: Money | null,
  revenueTtm: Money | null,
): CalcResult<Dec> {
  return capMultiple('X-03', marketCapitalization, 'revenueTtm', revenueTtm);
}

/** X-04 – P/B: `marketCap / equityAttributableToParent`. `equity ≤ 0` → `NOT_MEANINGFUL`. */
export function priceToBook(
  marketCapitalization: Money | null,
  equityAttributableToParent: Money | null,
): CalcResult<Dec> {
  return capMultiple(
    'X-04',
    marketCapitalization,
    'equityAttributableToParent',
    equityAttributableToParent,
  );
}

/** X-05 – EV/EBITDA: `ev / (operatingIncome + D&A)`. `ebitda ≤ 0` → `NOT_MEANINGFUL`. */
export function evToEbitda(
  enterpriseValueAmount: Money | null,
  operatingIncome: Money | null,
  depreciationAmortization: Money | null,
): CalcResult<Dec> {
  const prepared = prepare('X-05', {
    enterpriseValue: enterpriseValueAmount,
    operatingIncome,
    depreciationAmortization,
  });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const ebitda = values.operatingIncome.amount.plus(values.depreciationAmortization.amount);
  const invalid = checkDenominator(
    'X-05',
    inputs,
    ebitda,
    'EBITDA',
    DENOMINATOR.positiveMeaningful,
  );
  if (invalid) return invalid;
  return success('X-05', values.enterpriseValue.amount.div(ebitda), UNIT_MULTIPLE, inputs);
}
