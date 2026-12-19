import type { FormulaId } from '@/domain/formulas/formula-id';
import type { Unit } from './unit';

/** Képletazonosító a képletgyűjteményből (pl. `S-12`, `E-03`, `P-07`) – a lista: `formulas/formula-id.ts`. */
export type { FormulaId };

export type CalcFailureReason =
  | 'MISSING_INPUT'
  | 'INVALID_INPUT'
  | 'ZERO_DENOMINATOR'
  | 'NEGATIVE_DENOMINATOR'
  | 'NEGATIVE_BASE'
  | 'NOT_MEANINGFUL'
  | 'CURRENCY_MISMATCH'
  | 'PERIOD_MISMATCH'
  | 'DISCOUNT_RATE_NOT_ABOVE_GROWTH'
  | 'NO_CONVERGENCE';

export interface CalcWarning {
  readonly code: string;
  readonly messageHu: string;
}

/**
 * A felhasznált bemenetek decimális szövegként (a hiányzó bemenet `null`) – az átláthatósághoz és a naplózáshoz.
 * Pénzösszegnél csak az összeg szerepel; a pénznemet az eredmény mértékegysége hordozza.
 */
export type CalcInputs = Readonly<Record<string, string | null>>;

/** Egy képlet eredménye: siker értékkel és mértékegységgel, vagy hiba okkal. A képlet nem dob kivételt. */
export type CalcResult<T> =
  | {
      readonly ok: true;
      readonly formulaId: FormulaId;
      readonly value: T;
      readonly unit: Unit;
      readonly inputs: CalcInputs;
      readonly warnings: readonly CalcWarning[];
    }
  | {
      readonly ok: false;
      readonly formulaId: FormulaId;
      readonly reason: CalcFailureReason;
      readonly messageHu: string;
      readonly inputs: CalcInputs;
      readonly context?: string;
    };

export function success<T>(
  formulaId: FormulaId,
  value: T,
  unit: Unit,
  inputs: CalcInputs,
  warnings: readonly CalcWarning[] = [],
): CalcResult<T> {
  return { ok: true, formulaId, value, unit, inputs, warnings };
}

export function failure<T>(
  formulaId: FormulaId,
  reason: CalcFailureReason,
  messageHu: string,
  inputs: CalcInputs,
  context?: string,
): CalcResult<T> {
  return { ok: false, formulaId, reason, messageHu, inputs, ...(context ? { context } : {}) };
}
