import type { PeriodColumnView, ProvenanceView } from '@/application/dto/stock-analysis-view-model';
import type { NormalizedStatementPeriod } from '@/application/ports/financial-statements-provider';
import type { StoredStatements } from '@/application/ports/repositories';
import { trailingTwelveMonths } from '@/domain/financials/ttm';
import type { CalcResult } from '@/domain/shared/calc-result';
import type { CurrencyCode } from '@/domain/shared/currency';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { adjustmentKey, type SplitAdjustments } from './split-adjust';

export type StatementKind = 'incomeStatement' | 'balanceSheet' | 'cashFlow';

/** Darabszám jellegű sorok: nem pénzösszeg, és TTM-nél a legutóbbi negyedév értéke számít. */
const SHARE_LINES: ReadonlySet<string> = new Set([
  'weighted_shares_basic',
  'weighted_shares_diluted',
  'shares_outstanding',
]);

/** Egy megjelenített időszak (oszlop) adatai: a sorok `Money`-ként, a forrás és – TTM-nél – az X-14 eredmény. */
export interface PeriodData {
  readonly column: PeriodColumnView;
  readonly currency: CurrencyCode;
  money(kind: StatementKind, line: string): Money | null;
  shares(kind: StatementKind, line: string): Dec | null;
  /**
   * A sor számítási eredménye, ha a sor nem közvetlenül a forrás értéke: TTM-oszlopnál az X-14 aggregálás,
   * felosztásra igazított sornál az X-16 (a bemenetek az eredeti érték és a szorzó). Egyébként `null`.
   */
  lineCalc(kind: StatementKind, line: string): CalcResult<Money | Dec> | null;
  provenance(kind: StatementKind | null, line: string | null): ProvenanceView;
}

function columnLabel(period: NormalizedStatementPeriod['period']): string {
  if (period.type === 'TTM') return 'TTM';
  if (period.type === 'FY') return `FY ${period.fiscalYear ?? period.endDate.slice(0, 4)}`;
  return `${period.fiscalYear ?? period.endDate.slice(0, 4)} ${period.fiscalPeriod}`;
}

function provenanceFor(
  source: StoredStatements,
  period: NormalizedStatementPeriod,
  line: string | null,
): ProvenanceView {
  return {
    providerId: source.providerId,
    sourceRef: period.sourceRef,
    fetchedAt: source.fetchedAt,
    asOf: period.period.endDate,
    quality: source.quality,
    delay: 'periodic',
    lineSource: line === null ? null : (period.lineSources[line] ?? null),
  };
}

function column(period: NormalizedStatementPeriod): PeriodColumnView {
  return {
    key: `${period.period.type}-${period.period.endDate}`,
    labelHu: columnLabel(period.period),
    periodType: period.period.type,
    fiscalPeriod: period.period.fiscalPeriod,
    fiscalYear: period.period.fiscalYear,
    endDate: period.period.endDate,
    currency: period.currency,
    accountingStandard: period.accountingStandard,
    isRestated: period.isRestated,
  };
}

/** Egy tárolt (nem aggregált) időszak elérője. */
export function periodData(
  source: StoredStatements,
  period: NormalizedStatementPeriod,
  adjustments: SplitAdjustments = new Map(),
): PeriodData {
  const raw = (kind: StatementKind, line: string): Dec | null => period[kind][line] ?? null;
  return {
    column: column(period),
    currency: period.currency,
    money: (kind, line) => {
      const value = raw(kind, line);
      return value === null || SHARE_LINES.has(line) ? null : money(value, period.currency);
    },
    shares: (kind, line) => (SHARE_LINES.has(line) ? raw(kind, line) : null),
    lineCalc: (kind, line) => adjustments.get(adjustmentKey(period.period, kind, line)) ?? null,
    provenance: (_kind, line) => provenanceFor(source, period, line),
  };
}

/**
 * A legjobb forrás (a repository minőség szerint rendez: az első a legjobb) időszakai időrendben
 * (a legrégebbi elöl). Több forrás adatát nem keverjük: egy táblázat egy forrásból származik.
 */
export function chronologicalPeriods(
  stored: readonly StoredStatements[],
  adjustments: SplitAdjustments = new Map(),
): PeriodData[] {
  const best = stored[0];
  if (best === undefined) return [];
  return [...best.statements.periods]
    .sort((a, b) => a.period.endDate.localeCompare(b.period.endDate))
    .map((period) => periodData(best, period, adjustments));
}

export interface TtmResult {
  readonly data: PeriodData | null;
  /** Ha egyetlen forgalmi sor sem aggregálható: a domain magyar indoklása. */
  readonly unavailableReasonHu: string | null;
}

/**
 * TTM-oszlop (X-14) a legjobb forrás negyedéveiből: forgalmi sor = az utolsó 4 egymást követő negyedév összege,
 * állományi sor (mérleg) = a legutóbbi negyedév, darabszám = a legutóbbi negyedév értéke.
 */
export function trailingTwelveMonthsData(quarterly: readonly StoredStatements[]): TtmResult {
  const best = quarterly[0];
  const quarters = best ? [...best.statements.periods] : [];
  const latest = quarters.sort((a, b) => b.period.endDate.localeCompare(a.period.endDate))[0];
  if (best === undefined || latest === undefined) {
    return { data: null, unavailableReasonHu: 'A forrás nem közöl negyedéves adatot.' };
  }
  const cache = new Map<string, CalcResult<Money>>();
  const lines = (kind: StatementKind) => new Set(quarters.flatMap((q) => Object.keys(q[kind])));
  const calc = (kind: StatementKind, line: string): CalcResult<Money> => {
    const key = `${kind}|${line}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const result = trailingTwelveMonths(
      quarters.map((quarter) => {
        const value = quarter[kind][line] ?? null;
        return {
          period: quarter.period,
          value: value === null ? null : money(value, quarter.currency),
        };
      }),
      kind === 'balanceSheet' ? 'stock' : 'flow',
    );
    cache.set(key, result);
    return result;
  };
  const flowResults = (['incomeStatement', 'cashFlow'] as const).flatMap((kind) =>
    [...lines(kind)].filter((line) => !SHARE_LINES.has(line)).map((line) => calc(kind, line)),
  );
  const firstFailure = flowResults.find((result) => !result.ok);
  if (!flowResults.some((result) => result.ok)) {
    return {
      data: null,
      unavailableReasonHu:
        'A TTM-hez 4 egymást követő negyedév kell, a forrás ezt nem adja' +
        (firstFailure && !firstFailure.ok ? ` (${firstFailure.messageHu})` : '.'),
    };
  }
  const ttmPeriod: NormalizedStatementPeriod = {
    ...latest,
    period: {
      type: 'TTM',
      fiscalPeriod: 'TTM',
      fiscalYear: null,
      startDate: null,
      endDate: latest.period.endDate,
    },
  };
  return {
    unavailableReasonHu: null,
    data: {
      column: column(ttmPeriod),
      currency: latest.currency,
      money: (kind, line) => {
        if (SHARE_LINES.has(line)) return null;
        const result = calc(kind, line);
        return result.ok ? result.value : null;
      },
      shares: (kind, line) => (SHARE_LINES.has(line) ? (latest[kind][line] ?? null) : null),
      lineCalc: (kind, line) => (SHARE_LINES.has(line) ? null : calc(kind, line)),
      provenance: (_kind, line) => provenanceFor(best, ttmPeriod, line),
    },
  };
}
