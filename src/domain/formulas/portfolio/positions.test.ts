import { describe, expect, it } from 'vitest';
import { d, eur, expectFailure, okValue, usd } from '../test-helpers';
import { buildPosition, investedCapital } from './positions';
import { EXAMPLE_TRADES } from './test-fixtures';

describe('P-04 Invested Capital', () => {
  it('dokumentált: nettó befizetett 2210 − 645 = 1565; nyitott bekerülési érték 1657.5', () => {
    const result = okValue(investedCapital(EXAMPLE_TRADES));
    expect(result.netContributed.amount.toFixed()).toBe('1565');
    expect(result.openCostBasis.amount.toFixed()).toBe('1657.5');
    expect(okValue(investedCapital(EXAMPLE_TRADES, 'fifo')).openCostBasis.amount.toFixed()).toBe(
      '1707.5',
    );
  });
  it('hibás tranzakciólista hibája továbbadódik', () => {
    expectFailure(investedCapital([]), 'MISSING_INPUT');
  });
});

describe('buildPosition – pozíció a tranzakciókból', () => {
  it('a közös példa pozíciója aktuális árral', () => {
    const position = okValue(buildPosition(EXAMPLE_TRADES, usd('140')));
    expect(position.quantity.toFixed()).toBe('15');
    expect(position.averageCost?.amount.toFixed()).toBe('110.5');
    expect(position.costBasis.amount.toFixed()).toBe('1657.5');
    expect(position.realizedGain.amount.toFixed()).toBe('92.5');
    expect(position.buyOutflow.amount.toFixed()).toBe('2210');
    expect(position.netContributed.amount.toFixed()).toBe('1565');
    expect(position.marketValue?.amount.toFixed()).toBe('2100');
    expect(position.unrealizedGain?.amount.toFixed()).toBe('442.5');
  });
  it('ár nélkül a piaci érték és a nem realizált eredmény null (nem 0); lezárt pozíciónál nincs átlagár', () => {
    const position = okValue(buildPosition(EXAMPLE_TRADES, null));
    expect(position.marketValue).toBeNull();
    expect(position.unrealizedGain).toBeNull();
    const closed = okValue(
      buildPosition(
        [
          ...EXAMPLE_TRADES,
          { side: 'sell', date: '2025-07-01', quantity: d('15'), price: usd('150'), fee: usd('0') },
        ],
        usd('150'),
      ),
    );
    expect(closed.averageCost).toBeNull();
    expect(closed.unrealizedGain?.amount.toFixed()).toBe('0');
  });
  it('eltérő pénznemű vagy negatív ár; hibás lista', () => {
    expectFailure(buildPosition(EXAMPLE_TRADES, eur('140')), 'CURRENCY_MISMATCH');
    expectFailure(buildPosition(EXAMPLE_TRADES, usd('-1')), 'INVALID_INPUT');
    expectFailure(buildPosition([], usd('1')), 'MISSING_INPUT');
  });
});
