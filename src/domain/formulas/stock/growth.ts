import { type CalcResult, success } from '@/domain/shared/calc-result';
import { D, type Dec } from '@/domain/shared/decimal';
import type { Money } from '@/domain/shared/money';
import type { Period } from '@/domain/shared/period';
import { UNIT_MULTIPLE, UNIT_RATIO } from '@/domain/shared/unit';
import { fail, median, prepare } from '../calc-helpers';
import { warning } from '../warnings';

/** Kontextuscímke nem pozitív bázisnál: a felület ilyenkor szöveget mutat, nem százalékot. */
export type GrowthContext = 'TURNAROUND' | 'LOSS_NARROWED' | 'LOSS_WIDENED';

/** A növekedési ráta időszakai: azonos hosszúak legyenek (FY ↔ FY, Q2 ↔ előző évi Q2). */
export interface GrowthPeriods {
  readonly current: Period;
  readonly previous: Period;
}

function periodsMatch(periods: GrowthPeriods): boolean {
  const { current, previous } = periods;
  return (
    current.type === previous.type &&
    current.fiscalPeriod === previous.fiscalPeriod &&
    previous.endDate < current.endDate
  );
}

/**
 * S-09 (EPS) / S-10 (árbevétel) / S-11 (nettó eredmény) – Növekedési ráta: `(current − previous) / previous`.
 * Nem pozitív bázis → `NEGATIVE_BASE` kontextuscímkével; nyereségből veszteség → érvényes, `TO_LOSS` figyelmeztetéssel.
 */
export function growthRate(
  formulaId: 'S-09' | 'S-10' | 'S-11',
  current: Money | null,
  previous: Money | null,
  periods: GrowthPeriods | null = null,
): CalcResult<Dec> {
  const prepared = prepare(formulaId, { current, previous });
  if (!prepared.ok) return prepared.failure;
  const { inputs } = prepared;
  if (periods !== null && !periodsMatch(periods)) {
    return fail(
      formulaId,
      'PERIOD_MISMATCH',
      'A két időszak nem azonos hosszúságú vagy nem egymást követő.',
      inputs,
    );
  }
  const now = (current as Money).amount;
  const base = (previous as Money).amount;
  if (base.lte(0)) {
    const context: GrowthContext = now.gt(0)
      ? 'TURNAROUND'
      : now.gt(base)
        ? 'LOSS_NARROWED'
        : 'LOSS_WIDENED';
    return fail(
      formulaId,
      'NEGATIVE_BASE',
      'Nem pozitív kiinduló értékből a növekedési százalék félrevezető.',
      inputs,
      context,
    );
  }
  const warnings = now.lt(0) ? [warning('TO_LOSS')] : [];
  return success(formulaId, now.minus(base).div(base), UNIT_RATIO, inputs, warnings);
}

/** A DOL nevezőjének (árbevétel-változás) minimális abszolút értéke; alatta a hányados félrevezető. */
const MIN_REVENUE_CHANGE = new D('0.01');

/**
 * S-46 – Működési tőkeáttétel (DOL): `%ΔOperatingIncome / %ΔRevenue` egy évpárra.
 * `|%ΔRevenue| < 0.01` → `NOT_MEANINGFUL`; nem pozitív előző évi bázis → `NEGATIVE_BASE`.
 */
export function operatingLeverage(
  revenueCurrent: Money | null,
  revenuePrevious: Money | null,
  operatingIncomeCurrent: Money | null,
  operatingIncomePrevious: Money | null,
): CalcResult<Dec> {
  const prepared = prepare('S-46', {
    revenueCurrent,
    revenuePrevious,
    operatingIncomeCurrent,
    operatingIncomePrevious,
  });
  if (!prepared.ok) return prepared.failure;
  const { values, inputs } = prepared;
  const revenueBase = values.revenuePrevious.amount;
  const incomeBase = values.operatingIncomePrevious.amount;
  if (revenueBase.lte(0) || incomeBase.lte(0)) {
    return fail(
      'S-46',
      'NEGATIVE_BASE',
      'Nem pozitív előző évi árbevétel vagy üzemi eredmény mellett a DOL félrevezető.',
      inputs,
    );
  }
  const revenueChange = values.revenueCurrent.amount.minus(revenueBase).div(revenueBase);
  if (revenueChange.abs().lt(MIN_REVENUE_CHANGE)) {
    return fail(
      'S-46',
      'NOT_MEANINGFUL',
      'Az árbevétel változása 1%-nál kisebb, a DOL nevezője túl kicsi.',
      inputs,
    );
  }
  const incomeChange = values.operatingIncomeCurrent.amount.minus(incomeBase).div(incomeBase);
  return success('S-46', incomeChange.div(revenueChange), UNIT_MULTIPLE, inputs);
}

export interface OperatingYear {
  readonly revenue: Money | null;
  readonly operatingIncome: Money | null;
}

export interface OperatingLeverageSeries {
  /** Minden szomszédos évpár DOL-eredménye időrendben (az érvénytelen párok is, okkal). */
  readonly pairs: readonly CalcResult<Dec>[];
  readonly validPairCount: number;
  /** Medián és stabilitás (min–max); csak legalább 3 érvényes évpárnál, különben `null`. */
  readonly summary: { readonly median: Dec; readonly min: Dec; readonly max: Dec } | null;
}

/** Az értékeléshez szükséges érvényes évpárok minimális száma (S-46). */
export const MIN_VALID_DOL_PAIRS = 3;

/** S-46 – DOL-sorozat időrendbe rendezett évekre (legalább 2 év kell). */
export function operatingLeverageSeries(
  years: readonly OperatingYear[],
): CalcResult<OperatingLeverageSeries> {
  if (years.length < 2) {
    return fail('S-46', 'INVALID_INPUT', 'A DOL-sorozathoz legalább 2 egymást követő év kell.', {});
  }
  const pairs = years
    .slice(1)
    .map((year, index) =>
      operatingLeverage(
        year.revenue,
        years[index].revenue,
        year.operatingIncome,
        years[index].operatingIncome,
      ),
    );
  const valid = pairs.flatMap((pair) => (pair.ok ? [pair.value] : []));
  const summary =
    valid.length >= MIN_VALID_DOL_PAIRS
      ? { median: median(valid), min: D.min(...valid), max: D.max(...valid) }
      : null;
  const warnings = summary === null ? [warning('INSUFFICIENT_PAIRS')] : [];
  return success(
    'S-46',
    { pairs, validPairCount: valid.length, summary },
    UNIT_MULTIPLE,
    {},
    warnings,
  );
}
