import { type CalcResult, success } from '@/domain/shared/calc-result';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { moneyUnit } from '@/domain/shared/unit';
import { currencyMismatchFailure, describeInputs, fail } from '../calc-helpers';
import { replayTrades } from './cost-basis';
import type { CostBasisMethod, Trade } from './types';

export interface InvestedCapital {
  /** Nettó befizetett tőke: `Σ vételi kiáramlás − Σ eladási nettó bevétel`. */
  readonly netContributed: Money;
  /** A nyitott pozíció bekerülési értéke a választott módszerrel. */
  readonly openCostBasis: Money;
}

/** P-04 – Befektetett tőke: nettó befizetett tőke és a nyitott pozíció bekerülési értéke. */
export function investedCapital(
  trades: readonly Trade[],
  method: CostBasisMethod = 'average',
): CalcResult<InvestedCapital> {
  const state = replayTrades('P-04', trades, method);
  if (!state.ok) return state;
  const { currency, buyOutflow, sellProceeds, openCostBasis } = state.value;
  return success(
    'P-04',
    {
      netContributed: money(buyOutflow.minus(sellProceeds), currency),
      openCostBasis: money(openCostBasis, currency),
    },
    moneyUnit(currency),
    state.inputs,
  );
}

export interface Position {
  readonly quantity: Dec;
  /** P-01 – `null`, ha nincs nyitott darab. */
  readonly averageCost: Money | null;
  readonly costBasis: Money;
  /** P-02 */
  readonly realizedGain: Money;
  /** Teljes vételi kiáramlás (a P-05 nevezője). */
  readonly buyOutflow: Money;
  /** P-04 */
  readonly netContributed: Money;
  /** Piaci érték és P-03, ha az aktuális ár ismert; egyébként `null` (nem 0). */
  readonly marketValue: Money | null;
  readonly unrealizedGain: Money | null;
}

/**
 * Egy instrumentum pozíciója a rendezett tranzakciólistából (P-01…P-04 egyben): darabszám, bekerülési érték,
 * realizált eredmény, és – ha az aktuális ár ismert – piaci érték és nem realizált eredmény.
 */
export function buildPosition(
  trades: readonly Trade[],
  currentPrice: Money | null,
  method: CostBasisMethod = 'average',
): CalcResult<Position> {
  const state = replayTrades('P-04', trades, method);
  if (!state.ok) return state;
  const inputs = { ...state.inputs, ...describeInputs({ currentPrice }) };
  const { currency, openQuantity, openCostBasis, realizedGain, buyOutflow, sellProceeds } =
    state.value;
  if (currentPrice !== null && currentPrice.currency !== currency) {
    return currencyMismatchFailure('P-04', inputs, [currency, currentPrice.currency]);
  }
  if (currentPrice !== null && currentPrice.amount.lt(0)) {
    return fail('P-04', 'INVALID_INPUT', 'Az aktuális ár nem lehet negatív.', inputs);
  }
  const marketValue = currentPrice === null ? null : openQuantity.times(currentPrice.amount);
  const position: Position = {
    quantity: openQuantity,
    averageCost: openQuantity.isZero() ? null : money(openCostBasis.div(openQuantity), currency),
    costBasis: money(openCostBasis, currency),
    realizedGain: money(realizedGain, currency),
    buyOutflow: money(buyOutflow, currency),
    netContributed: money(buyOutflow.minus(sellProceeds), currency),
    marketValue: marketValue === null ? null : money(marketValue, currency),
    unrealizedGain: marketValue === null ? null : money(marketValue.minus(openCostBasis), currency),
  };
  return success('P-04', position, moneyUnit(currency), inputs);
}
