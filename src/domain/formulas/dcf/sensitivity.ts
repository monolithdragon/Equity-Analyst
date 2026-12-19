import { type CalcResult, success } from '@/domain/shared/calc-result';
import { D, type Dec } from '@/domain/shared/decimal';
import { moneyPerShareUnit } from '@/domain/shared/unit';
import { describeInputs, describeList, fail, missingInputFailure } from '../calc-helpers';
import { intrinsicValuePerShare } from './dcf-engine';
import type { DcfAssumptions } from './types';

/** Alapértelmezett rács (S-44): r = alap ± 2 pont 1 pontos lépéssel, g = alap ± 1 pont 0,5 pontos lépéssel. */
const DISCOUNT_RATE_STEP = new D('0.01');
const TERMINAL_GROWTH_STEP = new D('0.005');
const STEPS_EACH_SIDE = 2;

function axis(center: Dec, step: Dec): Dec[] {
  return Array.from({ length: STEPS_EACH_SIDE * 2 + 1 }, (_, index) =>
    center.plus(step.times(index - STEPS_EACH_SIDE)),
  );
}

/** Az alapértelmezett szenzitivitási tengelyek (5 × 5) a kiinduló `r` és `g` körül. */
export function defaultSensitivityAxes(
  discountRate: Dec,
  terminalGrowth: Dec,
): { discountRates: Dec[]; terminalGrowths: Dec[] } {
  return {
    discountRates: axis(discountRate, DISCOUNT_RATE_STEP),
    terminalGrowths: axis(terminalGrowth, TERMINAL_GROWTH_STEP),
  };
}

export interface SensitivityGrid {
  /** Oszlopok: diszkontráták növekvő sorrendben. */
  readonly discountRates: readonly Dec[];
  /** Sorok: terminális növekedési ráták növekvő sorrendben. */
  readonly terminalGrowths: readonly Dec[];
  /** `cells[sor][oszlop]` = a belső érték / részvény a `(terminalGrowths[sor], discountRates[oszlop])` párral; cellánkénti hibával. */
  readonly cells: readonly (readonly CalcResult<Dec>[])[];
}

/**
 * S-44 – DCF-szenzitivitási tábla: minden cellára a teljes DCF-lánc (S-37…S-42) az adott `(r, g)` párral.
 * Az `r ≤ g` cella `DISCOUNT_RATE_NOT_ABOVE_GROWTH` („Érvénytelen”). Saját tengelyek is megadhatók.
 */
export function buildSensitivityGrid(
  assumptions: DcfAssumptions,
  axes: { readonly discountRates?: readonly Dec[]; readonly terminalGrowths?: readonly Dec[] } = {},
): CalcResult<SensitivityGrid> {
  const { discountRate, terminalGrowth } = assumptions;
  const inputs = describeInputs({
    discountRate,
    terminalGrowth,
    ...describeList('axisDiscountRate', axes.discountRates ?? []),
    ...describeList('axisTerminalGrowth', axes.terminalGrowths ?? []),
  });
  const needsDefaults = axes.discountRates === undefined || axes.terminalGrowths === undefined;
  if (needsDefaults && (discountRate === null || terminalGrowth === null)) {
    const missing = [
      ...(discountRate === null ? ['discountRate'] : []),
      ...(terminalGrowth === null ? ['terminalGrowth'] : []),
    ];
    return missingInputFailure('S-44', inputs, missing);
  }
  const defaults = needsDefaults
    ? defaultSensitivityAxes(discountRate as Dec, terminalGrowth as Dec)
    : null;
  const discountRates = [...(axes.discountRates ?? defaults?.discountRates ?? [])].sort((a, b) =>
    a.cmp(b),
  );
  const terminalGrowths = [...(axes.terminalGrowths ?? defaults?.terminalGrowths ?? [])].sort(
    (a, b) => a.cmp(b),
  );
  if (discountRates.length === 0 || terminalGrowths.length === 0) {
    return fail('S-44', 'INVALID_INPUT', 'A szenzitivitási tengelyek nem lehetnek üresek.', inputs);
  }
  const cells = terminalGrowths.map((g) =>
    discountRates.map((r): CalcResult<Dec> => {
      const cell = intrinsicValuePerShare({ ...assumptions, discountRate: r, terminalGrowth: g });
      return cell.ok
        ? success('S-44', cell.value, cell.unit, cell.inputs, cell.warnings)
        : fail('S-44', cell.reason, cell.messageHu, cell.inputs);
    }),
  );
  return success(
    'S-44',
    { discountRates, terminalGrowths, cells },
    moneyPerShareUnit(assumptions.currency),
    inputs,
  );
}
