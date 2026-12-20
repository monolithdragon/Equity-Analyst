import type { NormalizedStatementPeriod } from '@/application/ports/financial-statements-provider';
import type { SplitEvent } from '@/application/ports/market-data-provider';
import type { StoredStatements } from '@/application/ports/repositories';
import {
  splitAdjustedPerShare,
  splitAdjustedShares,
  splitAdjustmentFactor,
} from '@/domain/financials/split-adjustment';
import type { CalcResult } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import type { IsoDate } from '@/domain/shared/period';
import type { StatementKind } from './statement-data';

/**
 * Soronként csoportok, mindegyik a saját részvényszám-idősorával dönt: egy időszakon belül a súlyozott részvényszám
 * (és az EPS) más bejelentésből származhat, mint a forgalomban lévő részvényszám (AAPL FY 2018: a súlyozott már
 * igazított, a forgalomban lévő még nem) – ezért nem lehet egyetlen időszakszintű szorzó.
 */
const GROUPS: readonly {
  readonly lines: readonly (readonly [StatementKind, string, 'perShare' | 'shares'])[];
  readonly observe: (period: NormalizedStatementPeriod) => Dec | null;
}[] = [
  {
    lines: [
      ['incomeStatement', 'eps_basic', 'perShare'],
      ['incomeStatement', 'eps_diluted', 'perShare'],
      ['incomeStatement', 'weighted_shares_basic', 'shares'],
      ['incomeStatement', 'weighted_shares_diluted', 'shares'],
    ],
    // Az EPS a súlyozott részvényszámmal együtt kerül közlésre; ennek hiányában a forgalomban lévő a jel.
    observe: (period) =>
      period.incomeStatement.weighted_shares_diluted ??
      period.incomeStatement.weighted_shares_basic ??
      period.balanceSheet.shares_outstanding ??
      null,
  },
  {
    lines: [['balanceSheet', 'shares_outstanding', 'shares']],
    observe: (period) => period.balanceSheet.shares_outstanding ?? null,
  },
];

/** Az igazítás eredménye soronként (visszakövethetőség: a cella az X-16 képletet mutatja). */
export type SplitAdjustments = ReadonlyMap<string, CalcResult<Money | Dec>>;

export const adjustmentKey = (
  period: NormalizedStatementPeriod['period'],
  kind: StatementKind,
  line: string,
) => `${period.type}|${period.endDate}|${kind}|${line}`;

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
    const series = GROUPS.map((group) =>
      source.statements.periods.map((period) => ({
        endDate: period.period.endDate,
        shares: group.observe(period),
      })),
    );
    const periods = source.statements.periods.map((period) => {
      const sections = {
        incomeStatement: { ...period.incomeStatement },
        balanceSheet: { ...period.balanceSheet },
        cashFlow: { ...period.cashFlow },
      };
      let changed = false;
      GROUPS.forEach((group, index) => {
        const observation = { endDate: period.period.endDate, shares: group.observe(period) };
        const factor = splitAdjustmentFactor(observation, series[index] ?? [], domainSplits, asOf);
        if (factor.ok && factor.value.eq(1)) return;
        for (const [kind, line, valueKind] of group.lines) {
          const raw = period[kind][line];
          if (raw === undefined || raw === null) continue;
          const result =
            valueKind === 'perShare'
              ? splitAdjustedPerShare(money(raw, period.currency), factor)
              : splitAdjustedShares(raw, factor);
          adjustments.set(adjustmentKey(period.period, kind, line), result);
          const adjusted = result.ok ? result.value : null;
          sections[kind][line] =
            adjusted === null ? null : 'amount' in adjusted ? adjusted.amount : adjusted;
          changed = true;
        }
      });
      return changed ? { ...period, ...sections } : period;
    });
    return { ...source, statements: { ...source.statements, periods } };
  });
  return { stored: adjustedSources, adjustments };
}
