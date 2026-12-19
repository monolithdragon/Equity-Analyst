import { type CalcResult, success } from '@/domain/shared/calc-result';
import { D, type Dec } from '@/domain/shared/decimal';
import { fail } from '../calc-helpers';
import { intrinsicValuePerShare, runDcf } from './dcf-engine';
import type { DcfAssumptions, DcfResult } from './types';

export interface ScenarioSet<T> {
  readonly bear: T;
  readonly base: T;
  readonly bull: T;
}

/** A Base-ből levezetett Bear/Bull eltolások (5.5); a felhasználó felülírhatja. */
export interface ScenarioAdjustments {
  /** A növekedési ráták relatív változása (0.5 = ±50%, a ráta abszolút értékéhez mérve). */
  readonly growthChange: Dec;
  /** A diszkontráta eltolása (0.01 = 1 százalékpont). */
  readonly discountRateShift: Dec;
  /** A terminális növekedés eltolása (0.005 = 0,5 százalékpont). */
  readonly terminalGrowthShift: Dec;
}

export const DEFAULT_SCENARIO_ADJUSTMENTS: ScenarioAdjustments = {
  growthChange: new D('0.5'),
  discountRateShift: new D('0.01'),
  terminalGrowthShift: new D('0.005'),
};

function shifted(
  base: DcfAssumptions,
  direction: 1 | -1,
  adjustments: ScenarioAdjustments,
): DcfAssumptions {
  // Bear (−1): kisebb növekedés, nagyobb r, kisebb g; Bull (+1): fordítva. A |g_t|-hez mért változás miatt
  // negatív növekedési ráta mellett is a Bear a rosszabb eset.
  const growthRates = base.growthRates.map((rate) =>
    rate === null ? null : rate.plus(rate.abs().times(adjustments.growthChange).times(direction)),
  );
  const discountRate =
    base.discountRate === null
      ? null
      : base.discountRate.minus(adjustments.discountRateShift.times(direction));
  const terminalGrowth =
    base.terminalGrowth === null
      ? null
      : base.terminalGrowth.plus(adjustments.terminalGrowthShift.times(direction));
  return { ...base, growthRates, discountRate, terminalGrowth };
}

/**
 * 5.5 – Bear / Base / Bull szcenáriók levezetése a Base-ből. Mindhárom teljes, önálló feltételezéskészlet;
 * csak a növekedési ráták, a diszkontráta és a terminális növekedés tér el.
 */
export function deriveScenarios(
  base: DcfAssumptions,
  adjustments: ScenarioAdjustments = DEFAULT_SCENARIO_ADJUSTMENTS,
): ScenarioSet<DcfAssumptions> {
  return { bear: shifted(base, -1, adjustments), base, bull: shifted(base, 1, adjustments) };
}

/** Mindhárom szcenárió DCF-futtatása (szcenáriónként saját eredménnyel vagy hibával). */
export function runScenarios(
  scenarios: ScenarioSet<DcfAssumptions>,
): ScenarioSet<CalcResult<DcfResult>> {
  return {
    bear: runDcf(scenarios.bear),
    base: runDcf(scenarios.base),
    bull: runDcf(scenarios.bull),
  };
}

export type ScenarioFactor = 'growthRates' | 'discountRate' | 'terminalGrowth';

export interface FactorAttribution {
  readonly factor: ScenarioFactor;
  /** A belső érték, ha a Base-ben csak ez az egy feltételezés áll a cél-szcenárió értékén. */
  readonly intrinsicPerShare: CalcResult<Dec>;
  /** Eltérés a Base belső értékétől; `null`, ha a futtatás érvénytelen (pl. `r ≤ g`). */
  readonly delta: Dec | null;
}

export interface ScenarioAttribution {
  readonly baseValue: Dec;
  readonly targetValue: Dec;
  readonly totalDifference: Dec;
  /** Tornádótábla: tényezőnkénti hatás. */
  readonly factors: readonly FactorAttribution[];
  /** A tényezőhatások összege és a teljes eltérés különbsége („kölcsönhatás”); `null`, ha egy tényező érvénytelen. */
  readonly interaction: Dec | null;
}

const FACTORS: readonly ScenarioFactor[] = ['growthRates', 'discountRate', 'terminalGrowth'];

/**
 * 5.5 – „Mi okozza a különbséget?” – egyváltozós attribúció: a Base-ből indulva egyszerre egy feltételezést
 * állítunk a cél-szcenárió értékére. A hatások nem feltétlenül adódnak össze; a maradék a `interaction`.
 */
export function attributeScenarioDifference(
  base: DcfAssumptions,
  target: DcfAssumptions,
): CalcResult<ScenarioAttribution> {
  const baseResult = intrinsicValuePerShare(base);
  if (!baseResult.ok) return baseResult;
  const targetResult = intrinsicValuePerShare(target);
  if (!targetResult.ok)
    return fail('S-42', targetResult.reason, targetResult.messageHu, targetResult.inputs);
  const baseValue = baseResult.value;
  const factors = FACTORS.map((factor): FactorAttribution => {
    const intrinsicPerShare = intrinsicValuePerShare({ ...base, [factor]: target[factor] });
    return {
      factor,
      intrinsicPerShare,
      delta: intrinsicPerShare.ok ? intrinsicPerShare.value.minus(baseValue) : null,
    };
  });
  const totalDifference = targetResult.value.minus(baseValue);
  const deltas = factors.map((item) => item.delta);
  const interaction = deltas.every((delta): delta is Dec => delta !== null)
    ? totalDifference.minus(deltas.reduce((sum, delta) => sum.plus(delta), new D(0)))
    : null;
  return success(
    'S-42',
    { baseValue, targetValue: targetResult.value, totalDifference, factors, interaction },
    baseResult.unit,
    baseResult.inputs,
  );
}
