import {
  type CalcFailureReason,
  type CalcInputs,
  type CalcResult,
  type CalcWarning,
  failure,
  type FormulaId,
  success,
} from '@/domain/shared/calc-result';
import type { CurrencyCode } from '@/domain/shared/currency';
import { D, type Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { moneyUnit, type Unit, UNIT_RATIO } from '@/domain/shared/unit';
import { warning } from './warnings';

/**
 * A képletek közös segédfüggvényei: bemenetleírás, hiányzó adat és pénznemegyezés ellenőrzése,
 * nevezők vizsgálata. Csak a `formulas/` modulok használják; a képletek nyilvános API-ja nem ez.
 */

export const ZERO = new D(0);
export const ONE = new D(1);
/** A súlyösszeg tűrése (E-01). */
export const WEIGHT_SUM_TOLERANCE = new D('0.000001');

/** Egy képlet bemenete: decimális szám, pénzösszeg, vagy hiányzó (`null`). */
export type FormulaInput = Dec | Money | null | undefined;

/** Sikertelen eredmény; bármely `CalcResult<T>` helyére beírható. */
export type Failure = CalcResult<never>;

export function isMoney(value: Dec | Money): value is Money {
  return 'currency' in value;
}

/** A bemenetek szöveges leírása a `CalcResult.inputs` mezőhöz (hiányzó → `null`). */
export function describeInputs(values: Readonly<Record<string, FormulaInput>>): CalcInputs {
  const described: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined) described[key] = null;
    else described[key] = isMoney(value) ? value.amount.toFixed() : value.toFixed();
  }
  return described;
}

export function fail(
  formulaId: FormulaId,
  reason: CalcFailureReason,
  messageHu: string,
  inputs: CalcInputs,
  context?: string,
): Failure {
  return failure<never>(formulaId, reason, messageHu, inputs, context);
}

export function missingInputFailure(
  formulaId: FormulaId,
  inputs: CalcInputs,
  missingKeys: readonly string[],
): Failure {
  return fail(
    formulaId,
    'MISSING_INPUT',
    `Hiányzó bemenet: ${missingKeys.join(', ')}. A hiányzó adat nem helyettesíthető 0-val.`,
    inputs,
  );
}

/** Az összes pénzösszeg közös pénzneme; eltérésnél az első két különböző pénznem. */
export function commonCurrency(
  values: readonly Money[],
):
  | { ok: true; currency: CurrencyCode | null }
  | { ok: false; currencies: readonly [CurrencyCode, CurrencyCode] } {
  const first = values[0];
  if (first === undefined) return { ok: true, currency: null };
  const other = values.find((value) => value.currency !== first.currency);
  return other
    ? { ok: false, currencies: [first.currency, other.currency] }
    : { ok: true, currency: first.currency };
}

export function currencyMismatchFailure(
  formulaId: FormulaId,
  inputs: CalcInputs,
  currencies: readonly [CurrencyCode, CurrencyCode],
): Failure {
  return fail(
    formulaId,
    'CURRENCY_MISMATCH',
    `Eltérő pénznemek (${currencies[0]}, ${currencies[1]}): előbb át kell váltani azonos pénznemre (P-14).`,
    inputs,
    `${currencies[0]}/${currencies[1]}`,
  );
}

export type Present<V> = { readonly [K in keyof V]-?: NonNullable<V[K]> };

export type Prepared<V> =
  | {
      readonly ok: true;
      readonly values: Present<V>;
      readonly inputs: CalcInputs;
      readonly currency: CurrencyCode | null;
    }
  | { readonly ok: false; readonly failure: Failure };

/**
 * A képletek első lépése: leírja a bemeneteket, ellenőrzi, hogy a kötelezők megvannak-e, és hogy
 * az összes (kötelező és opcionális) pénzösszeg azonos pénznemű-e.
 */
export function prepare<V extends Readonly<Record<string, FormulaInput>>>(
  formulaId: FormulaId,
  required: V,
  optional: Readonly<Record<string, FormulaInput>> = {},
): Prepared<V> {
  const inputs = describeInputs({ ...required, ...optional });
  const missingKeys = Object.entries(required)
    .filter(([, value]) => value === null || value === undefined)
    .map(([key]) => key);
  if (missingKeys.length > 0) {
    return { ok: false, failure: missingInputFailure(formulaId, inputs, missingKeys) };
  }
  const moneyValues = [...Object.values(required), ...Object.values(optional)].filter(
    (value): value is Money => value !== null && value !== undefined && isMoney(value),
  );
  const currency = commonCurrency(moneyValues);
  if (!currency.ok) {
    return { ok: false, failure: currencyMismatchFailure(formulaId, inputs, currency.currencies) };
  }
  return { ok: true, values: required as Present<V>, inputs, currency: currency.currency };
}

/** Pénzösszeg-bemenetek közös pénzneme a `prepare` után (ha a képletnek van pénzösszeg-bemenete, mindig megvan). */
export function currencyOf(prepared: { readonly currency: CurrencyCode | null }): CurrencyCode {
  if (prepared.currency === null) {
    throw new RangeError('A képletnek nincs pénzösszeg-bemenete – programozási hiba.');
  }
  return prepared.currency;
}

/** Mi történjen nulla, illetve negatív nevezőnél (`null`: a negatív nevező megengedett). */
export interface DenominatorRule {
  readonly zero: CalcFailureReason;
  readonly negative: CalcFailureReason | null;
}

/** A képletgyűjteményben előforduló nevezőszabályok. */
export const DENOMINATOR = {
  /** 0 → `ZERO_DENOMINATOR`; negatív → `NOT_MEANINGFUL` (pl. árrés negatív árbevétellel). */
  positiveOrNotMeaningful: { zero: 'ZERO_DENOMINATOR', negative: 'NOT_MEANINGFUL' },
  /** 0 → `ZERO_DENOMINATOR`; negatív → `INVALID_INPUT` (a mennyiség nem lehet negatív). */
  positiveOrInvalid: { zero: 'ZERO_DENOMINATOR', negative: 'INVALID_INPUT' },
  /** ≤ 0 → `NOT_MEANINGFUL` (pl. P/E nem pozitív EPS-sel a dokumentum szerint). */
  positiveMeaningful: { zero: 'NOT_MEANINGFUL', negative: 'NOT_MEANINGFUL' },
  /** ≤ 0 → `INVALID_INPUT`. */
  positiveValid: { zero: 'INVALID_INPUT', negative: 'INVALID_INPUT' },
  /** Csak a 0 hiba. */
  nonZero: { zero: 'ZERO_DENOMINATOR', negative: null },
} as const satisfies Readonly<Record<string, DenominatorRule>>;

function denominatorMessage(reason: CalcFailureReason, name: string): string {
  if (reason === 'ZERO_DENOMINATOR')
    return `A(z) ${name} értéke nulla, ezért a hányados nem számolható.`;
  if (reason === 'INVALID_INPUT') return `A(z) ${name} pozitív kell legyen.`;
  return `A(z) ${name} nem pozitív, ezért a mutató nem értelmezhető.`;
}

/** A nevező ellenőrzése a szabály szerint; `null`, ha a nevező rendben van. */
export function checkDenominator(
  formulaId: FormulaId,
  inputs: CalcInputs,
  denominator: Dec,
  name: string,
  rule: DenominatorRule,
): Failure | null {
  const reason = denominator.isZero() ? rule.zero : denominator.lt(0) ? rule.negative : null;
  return reason === null ? null : fail(formulaId, reason, denominatorMessage(reason, name), inputs);
}

/**
 * Két pénzösszeg hányadosa (pl. árrés, P/S): hiányzó adat, pénznem és nevező ellenőrzésével.
 * A számláló lehet negatív (pl. negatív FCF-hozam).
 */
export function moneyRatio(
  formulaId: FormulaId,
  numerator: { readonly name: string; readonly value: Money | null },
  denominator: { readonly name: string; readonly value: Money | null },
  rule: DenominatorRule,
  unit: Unit = UNIT_RATIO,
  warnings: readonly CalcWarning[] = [],
): CalcResult<Dec> {
  const prepared = prepare(formulaId, {
    [numerator.name]: numerator.value,
    [denominator.name]: denominator.value,
  });
  if (!prepared.ok) return prepared.failure;
  const top = numerator.value as Money;
  const bottom = denominator.value as Money;
  const invalid = checkDenominator(
    formulaId,
    prepared.inputs,
    bottom.amount,
    denominator.name,
    rule,
  );
  if (invalid) return invalid;
  return success(formulaId, top.amount.div(bottom.amount), unit, prepared.inputs, warnings);
}

/** A közölt és a számolt érték megengedett relatív eltérése (0,5%). */
export const REPORTED_VALUE_TOLERANCE = new D('0.005');

/**
 * Összegző tétel „közölt érték az elsődleges” szabállyal (pl. S-02, S-04, S-06, S-16, S-17, S-22):
 * ha a forrás közli a tételt, azt adjuk vissza; a részekből számolt érték csak ellenőrzés
 * (> 0,5% eltérés → `REPORTED_VALUE_DIFFERS`). Közölt érték nélkül a számolt érték az eredmény.
 */
export function sumWithReported<V extends Readonly<Record<string, Money | null>>>(
  formulaId: FormulaId,
  components: V,
  reported: Money | null,
  compute: (values: Present<V>) => Dec,
  extraWarnings: (value: Dec) => readonly CalcWarning[] = () => [],
): CalcResult<Money> {
  const prepared = prepare(formulaId, components, { reported });
  if (!prepared.ok) {
    if (reported === null || prepared.failure.ok || prepared.failure.reason !== 'MISSING_INPUT') {
      return prepared.failure;
    }
    const inputs = describeInputs({ ...components, reported });
    const present = Object.values(components).filter((value): value is Money => value !== null);
    const currency = commonCurrency([reported, ...present]);
    if (!currency.ok) return currencyMismatchFailure(formulaId, inputs, currency.currencies);
    return success(
      formulaId,
      reported,
      moneyUnit(reported.currency),
      inputs,
      extraWarnings(reported.amount),
    );
  }
  const computed = compute(prepared.values);
  const currency = currencyOf(prepared);
  const differs =
    reported !== null && relativeDifference(computed, reported.amount).gt(REPORTED_VALUE_TOLERANCE);
  const value = reported === null ? computed : reported.amount;
  const warnings = [
    ...(differs ? [warning('REPORTED_VALUE_DIFFERS')] : []),
    ...extraWarnings(value),
  ];
  return success(formulaId, money(value, currency), moneyUnit(currency), prepared.inputs, warnings);
}

/** Az első negatív érték `INVALID_INPUT` hibája, vagy `null`, ha mind ≥ 0. */
export function checkNonNegative(
  formulaId: FormulaId,
  inputs: CalcInputs,
  values: Readonly<Record<string, Dec>>,
): Failure | null {
  for (const [name, value] of Object.entries(values)) {
    if (value.lt(0))
      return fail(formulaId, 'INVALID_INPUT', `A(z) ${name} nem lehet negatív.`, inputs);
  }
  return null;
}

/** Ráta-jellegű bemenet: −100% vagy kisebb nem lehet (az `1 + r` nem lehet ≤ 0). */
export function checkRateAboveMinusOne(
  formulaId: FormulaId,
  inputs: CalcInputs,
  values: Readonly<Record<string, Dec>>,
): Failure | null {
  for (const [name, value] of Object.entries(values)) {
    if (value.lte(-1)) {
      return fail(
        formulaId,
        'INVALID_INPUT',
        `A(z) ${name} nem lehet −100% vagy annál kisebb.`,
        inputs,
      );
    }
  }
  return null;
}

/** Egy lista hiányzó elemeinek leírása `name_0`, `name_1` … kulcsokkal. */
export function describeList(
  name: string,
  values: readonly FormulaInput[],
): Record<string, FormulaInput> {
  return Object.fromEntries(values.map((value, index) => [`${name}_${index}`, value]));
}

/** Relatív eltérés `|a − b| / |b|`; ha `b = 0`, akkor `|a|` (így a 0 ↔ nem 0 eltérés is látszik). */
export function relativeDifference(a: Dec, b: Dec): Dec {
  const diff = a.minus(b).abs();
  return b.isZero() ? diff : diff.div(b.abs());
}

/** Medián (rendezett másolaton); üres listára nem hívható. */
export function median(values: readonly Dec[]): Dec {
  const sorted = [...values].sort((a, b) => a.cmp(b));
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : sorted[middle - 1].plus(sorted[middle]).div(2);
}
