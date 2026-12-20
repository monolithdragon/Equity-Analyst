import { describeInputs, fail, ONE } from '@/domain/formulas/calc-helpers';
import { warning } from '@/domain/formulas/warnings';
import { type CalcInputs, type CalcResult, success } from '@/domain/shared/calc-result';
import { D, type Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import type { IsoDate } from '@/domain/shared/period';
import { UNIT_NUMBER, UNIT_SHARES, moneyPerShareUnit } from '@/domain/shared/unit';

/** Egy felosztási esemény: `ratioFrom` régi részvényből `ratioTo` új lesz (4:1 felosztás → 1 → 4). */
export interface StockSplit {
  readonly date: IsoDate;
  readonly ratioFrom: Dec;
  readonly ratioTo: Dec;
}

/** Egy időszak részvényszáma (súlyozott vagy forgalomban lévő) – ebből derül ki, igazított-e már az adat. */
export interface ShareObservation {
  readonly endDate: IsoDate;
  readonly shares: Dec | null;
}

/** A felosztásnak tekintett arány: legalább 25%-os változás, kis egészek hányadosa (a nevező és a számláló ≤ 20). */
const MIN_SPLIT_CHANGE = new D('1.25');
const MAX_RATIO_TERM = 20;
const RATIO_TOLERANCE = new D('0.001');

/**
 * Valódi részvényfelosztás-e (és nem pl. leválás miatti árigazítás, mint az IBM 2021-es 1,046-os „felosztása”):
 * a szorzó vagy reciproka ≥ 1,25, és közelítőleg két ≤ 20 egész hányadosa (2:1, 3:2, 4:1, 1:10 …).
 */
export function isShareSplit(split: StockSplit): boolean {
  if (split.ratioFrom.lte(0) || split.ratioTo.lte(0)) return false;
  const factor = split.ratioTo.div(split.ratioFrom);
  const magnitude = factor.gte(ONE) ? factor : ONE.div(factor);
  if (magnitude.lt(MIN_SPLIT_CHANGE)) return false;
  for (let denominator = 1; denominator <= MAX_RATIO_TERM; denominator += 1) {
    const numerator = factor.times(denominator).toDecimalPlaces(0);
    if (numerator.lt(1) || numerator.gt(MAX_RATIO_TERM)) continue;
    if (numerator.div(denominator).minus(factor).abs().div(factor).lte(RATIO_TOLERANCE))
      return true;
  }
  return false;
}

/** Log-távolság: a részvényszámok arányának nagysága (szorzási értelemben szimmetrikus). */
const logDistance = (a: Dec, b: Dec) => a.div(b).ln().abs();

/**
 * X-16 – Felosztás-igazítási szorzó egy időszakra. Minden, az időszak vége után és `asOf`-ig történt valódi felosztásnál
 * eldönti, hogy a forrás értéke már igazított-e: az első, a felosztás után végződő (és a következő felosztás előtti)
 * időszak részvényszámához a szorzóval vagy anélkül van-e közelebb. Ha nincs ilyen későbbi időszak, a forrás nem
 * igazíthatott → igazítunk. Ha ellenőrizni kellene, de az időszak részvényszáma hiányzik → `MISSING_INPUT`.
 * Eredmény: a szorzó (1 = nincs igazítás); EPS ÷ szorzó, részvényszám × szorzó.
 */
export function splitAdjustmentFactor(
  period: ShareObservation,
  observations: readonly ShareObservation[],
  splits: readonly StockSplit[],
  asOf: IsoDate,
): CalcResult<Dec> {
  const relevant = splits
    .filter((split) => split.date > period.endDate && split.date <= asOf && isShareSplit(split))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (relevant.length === 0) return success('X-16', ONE, UNIT_NUMBER, {});

  const inputs: Record<string, string | null> = {
    ...describeInputs({ periodShares: period.shares }),
  };
  let factor = ONE;
  for (const [index, split] of relevant.entries()) {
    const splitFactor = split.ratioTo.div(split.ratioFrom);
    const next = relevant[index + 1]?.date;
    const reference = observations
      .filter(
        (item) =>
          item.shares !== null &&
          item.shares.gt(0) &&
          item.endDate >= split.date &&
          (next === undefined || item.endDate < next),
      )
      .sort((a, b) => a.endDate.localeCompare(b.endDate))[0];
    inputs[`split_${split.date}`] = splitFactor.toFixed();
    if (reference === undefined) {
      factor = factor.times(splitFactor);
      continue;
    }
    inputs[`referenceShares_${reference.endDate}`] = (reference.shares as Dec).toFixed();
    if (period.shares === null || period.shares.lte(0)) {
      return fail(
        'X-16',
        'MISSING_INPUT',
        'Hiányzó bemenet: periodShares. A felosztás-igazítás részvényszám nélkül nem ellenőrizhető.',
        inputs as CalcInputs,
      );
    }
    const current = period.shares.times(factor);
    const referenceShares = reference.shares as Dec;
    if (
      logDistance(current.times(splitFactor), referenceShares).lt(
        logDistance(current, referenceShares),
      )
    ) {
      factor = factor.times(splitFactor);
    }
  }
  inputs.factor = factor.toFixed();
  const warnings = factor.eq(ONE) ? [] : [warning('SPLIT_ADJUSTED')];
  return success('X-16', factor, UNIT_NUMBER, inputs as CalcInputs, warnings);
}

function applied<T>(
  value: T | null,
  factorResult: CalcResult<Dec>,
  name: string,
  describe: (item: T) => string,
  compute: (item: T, factor: Dec) => CalcResult<T>,
): CalcResult<T> {
  if (!factorResult.ok) return factorResult;
  if (value === null) {
    return fail(
      'X-16',
      'MISSING_INPUT',
      `Hiányzó bemenet: ${name}. A hiányzó adat nem helyettesíthető 0-val.`,
      {
        ...factorResult.inputs,
        [name]: null,
      },
    );
  }
  const result = compute(value, factorResult.value);
  return result.ok
    ? {
        ...result,
        inputs: { ...factorResult.inputs, [name]: describe(value) },
        warnings: factorResult.warnings,
      }
    : result;
}

/** X-16 alkalmazása egy részvényre jutó értékre (EPS): `value / factor`. */
export function splitAdjustedPerShare(
  value: Money | null,
  factorResult: CalcResult<Dec>,
): CalcResult<Money> {
  return applied(
    value,
    factorResult,
    'reportedValue',
    (item) => item.amount.toFixed(),
    (item, factor) =>
      success(
        'X-16',
        money(item.amount.div(factor), item.currency),
        moneyPerShareUnit(item.currency),
        {},
      ),
  );
}

/** X-16 alkalmazása részvényszámra: `shares × factor`. */
export function splitAdjustedShares(
  value: Dec | null,
  factorResult: CalcResult<Dec>,
): CalcResult<Dec> {
  return applied(
    value,
    factorResult,
    'reportedShares',
    (item) => item.toFixed(),
    (item, factor) => success('X-16', item.times(factor), UNIT_SHARES, {}),
  );
}

/** Egy árfolyampont (időrendbe rendezett sorhoz). */
export interface PricePointForSplit {
  readonly date: IsoDate;
  readonly value: Dec;
}

/**
 * X-16 árfolyam-idősorra: minden valódi felosztásnál megnézi, hogy a sorban a felosztás napján a szorzónak megfelelő
 * ugrás van-e (az utolsó előtti és az első utáni pont aránya a szorzóhoz vagy az 1-hez van közelebb, log-távolsággal).
 * Ha igen, a forrás nem igazított → a felosztás előtti pontokat elosztja a szorzóval. Ha a sor nem fedi a felosztást,
 * vagy már igazított, változatlanul hagyja. Az alkalmazott felosztásokat visszaadja (a megjelenítés jelzi).
 */
export function splitAdjustedPrices(
  points: readonly PricePointForSplit[],
  splits: readonly StockSplit[],
): { readonly points: PricePointForSplit[]; readonly applied: StockSplit[] } {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const applied: StockSplit[] = [];
  let adjusted = sorted;
  for (const split of [...splits]
    .filter(isShareSplit)
    .sort((a, b) => b.date.localeCompare(a.date))) {
    const before = adjusted.filter((point) => point.date < split.date).at(-1);
    const after = adjusted.find((point) => point.date >= split.date);
    if (before === undefined || after === undefined || before.value.lte(0) || after.value.lte(0)) {
      continue;
    }
    const factor = split.ratioTo.div(split.ratioFrom);
    if (
      logDistance(before.value.div(factor), after.value).lt(logDistance(before.value, after.value))
    ) {
      adjusted = adjusted.map((point) =>
        point.date < split.date ? { date: point.date, value: point.value.div(factor) } : point,
      );
      applied.push(split);
    }
  }
  return { points: adjusted, applied: applied.reverse() };
}
