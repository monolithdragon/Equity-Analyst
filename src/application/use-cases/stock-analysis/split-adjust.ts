import type { NormalizedStatementPeriod } from '@/application/ports/financial-statements-provider';
import type { SplitEvent } from '@/application/ports/market-data-provider';
import type { StoredStatements } from '@/application/ports/repositories';
import {
  type ShareObservation,
  splitAdjustedPerShare,
  splitAdjustedShares,
  splitAdjustmentFactor,
} from '@/domain/financials/split-adjustment';
import type { CalcResult } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import type { IsoDate } from '@/domain/shared/period';
import type { StatementKind } from './statement-data';

/** Egy részvényre jutó sorok (÷ szorzó) és részvényszám-sorok (× szorzó). */
const PER_SHARE_LINES: readonly [StatementKind, string][] = [
  ['incomeStatement', 'eps_basic'],
  ['incomeStatement', 'eps_diluted'],
];
const SHARE_LINES: readonly [StatementKind, string][] = [
  ['incomeStatement', 'weighted_shares_basic'],
  ['incomeStatement', 'weighted_shares_diluted'],
  ['balanceSheet', 'shares_outstanding'],
];

/** Az igazítás eredménye soronként (visszakövethetőség: a cella az X-16 képletet mutatja). */
export type SplitAdjustments = ReadonlyMap<string, CalcResult<Money | Dec>>;

export const adjustmentKey = (
  period: NormalizedStatementPeriod['period'],
  kind: StatementKind,
  line: string,
) => `${period.type}|${period.endDate}|${kind}|${line}`;

/** Az időszak részvényszáma az ellenőrzéshez: hígított súlyozott, alap súlyozott, végül a forgalomban lévő. */
function observation(period: NormalizedStatementPeriod): ShareObservation {
  return {
    endDate: period.period.endDate,
    shares:
      period.incomeStatement.weighted_shares_diluted ??
      period.incomeStatement.weighted_shares_basic ??
      period.balanceSheet.shares_outstanding ??
      null,
  };
}

/**
 * Részvényfelosztás-igazítás (X-16, T-07-14) egy forrás időszakaira: a felosztás előtti, nem igazított EPS-t és
 * részvényszámot a mai részvényszámra számítja át. Ha az igazítás nem ellenőrizhető (hiányzik a részvényszám),
 * a sor értéke `null` lesz az okkal – nem marad csendben összevethetetlen érték a táblázatban.
 */
export function adjustForSplits(
  stored: readonly StoredStatements[],
  splits: readonly SplitEvent[],
  asOf: IsoDate,
): { readonly stored: StoredStatements[]; readonly adjustments: SplitAdjustments } {
  const adjustments = new Map<string, CalcResult<Money | Dec>>();
  if (splits.length === 0) return { stored: [...stored], adjustments };
  const domainSplits = splits.map((split) => ({
    date: split.effectiveDate,
    ratioFrom: split.ratioFrom,
    ratioTo: split.ratioTo,
  }));

  const adjustedSources = stored.map((source) => {
    const observations = source.statements.periods.map(observation);
    const periods = source.statements.periods.map((period) => {
      const factor = splitAdjustmentFactor(observation(period), observations, domainSplits, asOf);
      if (factor.ok && factor.value.eq(1)) return period;
      const sections = {
        incomeStatement: { ...period.incomeStatement },
        balanceSheet: { ...period.balanceSheet },
        cashFlow: { ...period.cashFlow },
      };
      for (const [kind, line] of PER_SHARE_LINES) {
        const raw = period[kind][line];
        if (raw === undefined || raw === null) continue;
        const result = splitAdjustedPerShare(money(raw, period.currency), factor);
        adjustments.set(adjustmentKey(period.period, kind, line), result);
        sections[kind][line] = result.ok ? result.value.amount : null;
      }
      for (const [kind, line] of SHARE_LINES) {
        const raw = period[kind][line];
        if (raw === undefined || raw === null) continue;
        const result = splitAdjustedShares(raw, factor);
        adjustments.set(adjustmentKey(period.period, kind, line), result);
        sections[kind][line] = result.ok ? result.value : null;
      }
      return { ...period, ...sections };
    });
    return { ...source, statements: { ...source.statements, periods } };
  });
  return { stored: adjustedSources, adjustments };
}
