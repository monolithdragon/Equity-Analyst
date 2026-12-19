import { type CalcResult, type FormulaId, success } from '@/domain/shared/calc-result';
import type { CurrencyCode } from '@/domain/shared/currency';
import type { Dec } from '@/domain/shared/decimal';
import { type Money, money } from '@/domain/shared/money';
import { isIsoDate } from '@/domain/shared/period';
import { moneyPerShareUnit, moneyUnit } from '@/domain/shared/unit';
import {
  commonCurrency,
  currencyMismatchFailure,
  describeInputs,
  fail,
  missingInputFailure,
  ZERO,
} from '../calc-helpers';
import type { CostBasisMethod, Trade } from './types';

/** Egy nyitott tétel (FIFO-nál vételenként; átlagárnál egyetlen összevont tétel). */
export interface OpenLot {
  readonly quantity: Dec;
  /** Egy darab bekerülési értéke a díjjal együtt. */
  readonly costPerShare: Dec;
}

/** A tranzakciók visszajátszásának eredménye (a pénzösszegek a pozíció pénznemében). */
export interface CostBasisState {
  readonly currency: CurrencyCode;
  readonly openQuantity: Dec;
  readonly openCostBasis: Dec;
  readonly realizedGain: Dec;
  /** `Σ (q × price + fee)` a vételekre – a teljes vételi kiáramlás. */
  readonly buyOutflow: Dec;
  /** `Σ (q × price − fee)` az eladásokra – a nettó eladási bevétel. */
  readonly sellProceeds: Dec;
  readonly lots: readonly OpenLot[];
}

function describeTrades(trades: readonly Trade[]) {
  return describeInputs(
    Object.fromEntries(
      trades.flatMap((trade, index) => [
        [`${trade.side}_${index}_quantity`, trade.quantity],
        [`${trade.side}_${index}_price`, trade.price],
        [`${trade.side}_${index}_fee`, trade.fee],
      ]),
    ),
  );
}

/**
 * A tranzakciók időrendi visszajátszása (P-01…P-04 közös motorja). Eladás az átlagárat nem változtatja;
 * FIFO-nál az eladás a legrégebbi tételeket fogyasztja. Ellenőrzi az időrendet, a pénznemet és azt,
 * hogy ne lehessen többet eladni, mint amennyi nyitva van (short nem támogatott).
 */
export function replayTrades(
  formulaId: FormulaId,
  trades: readonly Trade[],
  method: CostBasisMethod,
): CalcResult<CostBasisState> {
  const inputs = describeTrades(trades);
  if (trades.length === 0) return missingInputFailure(formulaId, inputs, ['trades']);
  const currency = commonCurrency(trades.flatMap((trade) => [trade.price, trade.fee]));
  if (!currency.ok) return currencyMismatchFailure(formulaId, inputs, currency.currencies);
  for (const [index, trade] of trades.entries()) {
    if (!isIsoDate(trade.date))
      return fail(formulaId, 'INVALID_INPUT', `Érvénytelen dátum: ${trade.date}.`, inputs);
    if (index > 0 && trade.date < trades[index - 1].date) {
      return fail(formulaId, 'INVALID_INPUT', 'A tranzakciók nincsenek időrendben.', inputs);
    }
    if (trade.quantity.lte(0))
      return fail(formulaId, 'INVALID_INPUT', 'A darabszám pozitív kell legyen.', inputs);
    if (trade.price.amount.lt(0) || trade.fee.amount.lt(0)) {
      return fail(formulaId, 'INVALID_INPUT', 'Az ár és a díj nem lehet negatív.', inputs);
    }
  }

  let lots: OpenLot[] = [];
  let realized = ZERO;
  let buyOutflow = ZERO;
  let sellProceeds = ZERO;
  for (const trade of trades) {
    const gross = trade.quantity.times(trade.price.amount);
    if (trade.side === 'buy') {
      const cost = gross.plus(trade.fee.amount);
      buyOutflow = buyOutflow.plus(cost);
      const lot = { quantity: trade.quantity, costPerShare: cost.div(trade.quantity) };
      if (method === 'fifo' || lots.length === 0) {
        lots.push(lot);
      } else {
        const quantity = lots[0].quantity.plus(trade.quantity);
        const total = lots[0].quantity.times(lots[0].costPerShare).plus(cost);
        lots = [{ quantity, costPerShare: total.div(quantity) }];
      }
      continue;
    }
    const open = lots.reduce((sum, lot) => sum.plus(lot.quantity), ZERO);
    if (trade.quantity.gt(open)) {
      return fail(
        formulaId,
        'INVALID_INPUT',
        'Nem adható el több darab, mint amennyi nyitva van.',
        inputs,
      );
    }
    const proceeds = gross.minus(trade.fee.amount);
    sellProceeds = sellProceeds.plus(proceeds);
    let remaining = trade.quantity;
    let consumedCost = ZERO;
    const nextLots: OpenLot[] = [];
    for (const lot of lots) {
      if (remaining.isZero()) {
        nextLots.push(lot);
        continue;
      }
      const used = remaining.lt(lot.quantity) ? remaining : lot.quantity;
      consumedCost = consumedCost.plus(used.times(lot.costPerShare));
      remaining = remaining.minus(used);
      if (used.lt(lot.quantity))
        nextLots.push({ quantity: lot.quantity.minus(used), costPerShare: lot.costPerShare });
    }
    lots = nextLots;
    realized = realized.plus(proceeds.minus(consumedCost));
  }

  const openQuantity = lots.reduce((sum, lot) => sum.plus(lot.quantity), ZERO);
  const openCostBasis = lots.reduce(
    (sum, lot) => sum.plus(lot.quantity.times(lot.costPerShare)),
    ZERO,
  );
  const state: CostBasisState = {
    currency: currency.currency as CurrencyCode,
    openQuantity,
    openCostBasis,
    realizedGain: realized,
    buyOutflow,
    sellProceeds,
    lots,
  };
  return success(formulaId, state, moneyUnit(state.currency), inputs);
}

/**
 * P-01 – Átlagos bekerülési ár (díjjal) a nyitott pozícióra. Átlagármódszernél a súlyozott átlag
 * (`Σ (q × price + fee) / Σ q`, eladás nem változtatja); FIFO-nál a megmaradt tételek átlaga.
 */
export function averageCost(
  trades: readonly Trade[],
  method: CostBasisMethod = 'average',
): CalcResult<Money> {
  const state = replayTrades('P-01', trades, method);
  if (!state.ok) return state;
  const { openQuantity, openCostBasis, currency } = state.value;
  if (openQuantity.isZero()) {
    return fail(
      'P-01',
      'NOT_MEANINGFUL',
      'Nincs nyitott pozíció, ezért nincs átlagos bekerülési ár.',
      state.inputs,
    );
  }
  return success(
    'P-01',
    money(openCostBasis.div(openQuantity), currency),
    moneyPerShareUnit(currency),
    state.inputs,
  );
}

/** P-02 – Realizált nyereség: `Σ [(q_sell × price − fee) − q_sell × costPerShare]` a választott módszerrel. */
export function realizedGain(
  trades: readonly Trade[],
  method: CostBasisMethod = 'average',
): CalcResult<Money> {
  const state = replayTrades('P-02', trades, method);
  if (!state.ok) return state;
  const { realizedGain: value, currency } = state.value;
  return success('P-02', money(value, currency), moneyUnit(currency), state.inputs);
}

/** P-03 – Nem realizált nyereség: `q_open × currentPrice − costBasisOpen`. */
export function unrealizedGain(
  trades: readonly Trade[],
  currentPrice: Money | null,
  method: CostBasisMethod = 'average',
): CalcResult<Money> {
  const state = replayTrades('P-03', trades, method);
  if (!state.ok) return state;
  const inputs = { ...state.inputs, ...describeInputs({ currentPrice }) };
  if (currentPrice === null) return missingInputFailure('P-03', inputs, ['currentPrice']);
  const { currency, openQuantity, openCostBasis } = state.value;
  if (currentPrice.currency !== currency)
    return currencyMismatchFailure('P-03', inputs, [currency, currentPrice.currency]);
  if (currentPrice.amount.lt(0))
    return fail('P-03', 'INVALID_INPUT', 'Az aktuális ár nem lehet negatív.', inputs);
  const value = openQuantity.times(currentPrice.amount).minus(openCostBasis);
  return success('P-03', money(value, currency), moneyUnit(currency), inputs);
}
