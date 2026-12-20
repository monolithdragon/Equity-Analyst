import type {
  MetricView,
  PriceHistoryView,
  PriceRangeKey,
  PriceRangeView,
  ProvenanceView,
} from '@/application/dto/stock-analysis-view-model';
import type { SplitEvent } from '@/application/ports/market-data-provider';
import type { StoredPriceBar } from '@/application/ports/repositories';
import { splitAdjustedPrices } from '@/domain/financials/split-adjustment';
import { yearsBetween } from '@/domain/formulas/general/cagr';
import {
  findStartObservation,
  type PricePoint,
  periodReturn,
  rangeStartDate,
  type ReturnRange,
} from '@/domain/formulas/general/returns';
import type { CalcResult } from '@/domain/shared/calc-result';
import { type Dec, toDecimalString } from '@/domain/shared/decimal';
import { metricFromCalc } from './metric-view';

const RANGES: readonly { readonly key: PriceRangeKey; readonly labelHu: string }[] = [
  { key: '1M', labelHu: '1H' },
  { key: '3M', labelHu: '3H' },
  { key: '6M', labelHu: '6H' },
  { key: 'YTD', labelHu: 'YTD' },
  { key: '1Y', labelHu: '1É' },
  { key: '3Y', labelHu: '3É' },
  { key: '5Y', labelHu: '5É' },
  { key: '10Y', labelHu: '10É' },
  { key: 'MAX', labelHu: 'Max' },
];
/** Évesített hozam csak 1 évnél hosszabb időszaknál (X-11, S-34). */
const ANNUALIZED: ReadonlySet<PriceRangeKey> = new Set(['3Y', '5Y', '10Y', 'MAX']);

/** Az igazított záróár, ha a forrás adja, különben a záróár (az AV heti sora nem igazított). */
const priceOf = (bar: StoredPriceBar): Dec => bar.adjustedClose ?? bar.close;

/**
 * Napi idősor + a napi kezdete előtti heti pontok (nem USA-jegyzésnél a napi forrás csak ~100 napot ad, a hosszú
 * múlt heti; ADR-0006). Időrendben, naponként egy pont.
 */
export function mergeSeries(
  daily: readonly StoredPriceBar[],
  weekly: readonly StoredPriceBar[],
): { readonly points: PricePoint[]; readonly dailyFrom: string | null } {
  const sortedDaily = [...daily].sort((a, b) => a.date.localeCompare(b.date));
  const dailyFrom = sortedDaily[0]?.date ?? null;
  const older = weekly
    .filter((bar) => dailyFrom === null || bar.date < dailyFrom)
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    points: [...older, ...sortedDaily].map((bar) => ({ date: bar.date, value: priceOf(bar) })),
    dailyFrom,
  };
}

/** X-11 eredménye (`PeriodReturn`) két külön mutatóra bontva: teljes és évesített hozam. */
function returnViews(
  result: CalcResult<{ readonly cumulative: Dec; readonly annualized: Dec | null }>,
  labelHu: string,
  provenance: ProvenanceView | null,
  withAnnualized: boolean,
): { readonly cumulative: MetricView; readonly annualized: MetricView | null } {
  const meta = (id: string, label: string) => ({
    id,
    labelHu: label,
    basisHu: labelHu,
    provenance,
  });
  const cumulative = metricFromCalc(
    result.ok ? { ...result, value: result.value.cumulative } : result,
    meta('period_return', 'Időszaki hozam'),
  );
  if (!withAnnualized || !result.ok || result.value.annualized === null) {
    return { cumulative, annualized: null };
  }
  return {
    cumulative,
    annualized: metricFromCalc(
      { ...result, value: result.value.annualized },
      meta('annualized_return', 'Évesített hozam'),
    ),
  };
}

/**
 * Árfolyamgrafikon adatai (T-07-11, FR-STK-09): a pontok és időszakonként az elérhetőség, a kezdőpont és a hozam
 * (X-11). Az időszak csak akkor aktív, ha a sor eléri a kezdőnapját; a „Max” mindig, ha van legalább két pont.
 */
export function buildPriceHistory(
  daily: readonly StoredPriceBar[],
  weekly: readonly StoredPriceBar[],
  provenance: ProvenanceView | null,
  splits: readonly SplitEvent[] = [],
  splitHistoryKnown = true,
): PriceHistoryView {
  const merged = mergeSeries(daily, weekly);
  const dailyFrom = merged.dailyFrom;
  // X-16: a nem igazított forrás (pl. az AV heti sora) felosztás előtti árai a felosztásra igazítva.
  const adjusted = splitAdjustedPrices(
    merged.points,
    splits.map((split) => ({
      date: split.effectiveDate,
      ratioFrom: split.ratioFrom,
      ratioTo: split.ratioTo,
    })),
  );
  const points = adjusted.points;
  const end = points.at(-1);
  const ranges: PriceRangeView[] = RANGES.map(({ key, labelHu }) => {
    const start =
      end === undefined || points.length < 2
        ? null
        : key === 'MAX'
          ? (points[0] ?? null)
          : findStartObservation(points, rangeStartDate(key as ReturnRange, end.date));
    if (start === null || end === undefined || start.date === end.date) {
      return {
        key,
        labelHu,
        available: false,
        startDate: null,
        periodReturn: null,
        annualizedReturn: null,
      };
    }
    const years = ANNUALIZED.has(key) ? yearsBetween(start.date, end.date) : null;
    const views = returnViews(
      periodReturn(start.value, end.value, years),
      labelHu,
      provenance,
      ANNUALIZED.has(key),
    );
    return {
      key,
      labelHu,
      available: true,
      startDate: start.date,
      periodReturn: views.cumulative,
      annualizedReturn: views.annualized,
    };
  });
  return {
    currency: daily[0]?.currency ?? weekly[0]?.currency ?? null,
    points: points.map((point) => ({ date: point.date, close: toDecimalString(point.value) })),
    dailyFrom,
    ranges,
    provenance,
    splitHistoryKnown,
    splitAdjustments: adjusted.applied.map((split) => ({
      date: split.date,
      factor: toDecimalString(split.ratioTo.div(split.ratioFrom)),
    })),
  };
}
