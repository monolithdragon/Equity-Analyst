import type { Dec } from '@/domain/shared/decimal';
import type { IsoDate } from '@/domain/shared/period';

/** Egy napi árfolyam-megfigyelés: a napi csúcs/mélypont hiányozhat, ilyenkor a záróár számít. */
export interface PriceObservation {
  readonly date: IsoDate;
  readonly high: Dec | null;
  readonly low: Dec | null;
  readonly close: Dec;
}

export interface PriceRangeSummary {
  readonly high: Dec;
  readonly highDate: IsoDate;
  readonly low: Dec;
  readonly lowDate: IsoDate;
  /** Az első és utolsó felhasznált megfigyelés napja – ebből látszik, ha az adat nem fedi le a teljes időszakot. */
  readonly firstDate: IsoDate;
  readonly lastDate: IsoDate;
  readonly observationCount: number;
}

/**
 * Árfolyamsáv (pl. 52 hetes csúcs és mélypont) a `from ≤ date ≤ to` megfigyelésekből. A napi csúcsot / mélypontot
 * használja, ha ismert, különben a záróárat. Nincs megfigyelés → `null` (hiányzó adat, nem 0).
 */
export function priceRange(
  observations: readonly PriceObservation[],
  from: IsoDate,
  to: IsoDate,
): PriceRangeSummary | null {
  const inRange = observations
    .filter((item) => item.date >= from && item.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date));
  const first = inRange[0];
  if (first === undefined) return null;
  let high = { value: first.high ?? first.close, date: first.date };
  let low = { value: first.low ?? first.close, date: first.date };
  for (const item of inRange.slice(1)) {
    const itemHigh = item.high ?? item.close;
    const itemLow = item.low ?? item.close;
    if (itemHigh.gt(high.value)) high = { value: itemHigh, date: item.date };
    if (itemLow.lt(low.value)) low = { value: itemLow, date: item.date };
  }
  return {
    high: high.value,
    highDate: high.date,
    low: low.value,
    lowDate: low.date,
    firstDate: first.date,
    lastDate: (inRange.at(-1) as PriceObservation).date,
    observationCount: inRange.length,
  };
}
