import { describe, expect, it } from 'vitest';
import { d, eur, expectFailure, okValue, usd } from '../test-helpers';
import { averageCost, realizedGain, replayTrades, unrealizedGain } from './cost-basis';
import { EXAMPLE_TRADES } from './test-fixtures';
import type { Trade } from './types';

describe('P-01 Average Cost', () => {
  it('dokumentált: (1000 + 5 + 1200 + 5) / 20 = 110.5; eladás nem változtatja', () => {
    expect(okValue(averageCost(EXAMPLE_TRADES.slice(0, 2))).amount.toFixed()).toBe('110.5');
    expect(okValue(averageCost(EXAMPLE_TRADES)).amount.toFixed()).toBe('110.5');
  });
  it('FIFO-nál a megmaradt tételek átlaga: (5 × 100.5 + 10 × 120.5) / 15', () => {
    expect(okValue(averageCost(EXAMPLE_TRADES, 'fifo')).amount.toFixed()).toBe(
      '113.8333333333333333333333333333333',
    );
  });
  it('teljes eladás után nincs nyitott pozíció → NOT_MEANINGFUL', () => {
    const closed: Trade[] = [
      ...EXAMPLE_TRADES,
      { side: 'sell', date: '2025-07-01', quantity: d('15'), price: usd('150'), fee: usd('0') },
    ];
    expectFailure(averageCost(closed), 'NOT_MEANINGFUL');
  });
  it('eladás utáni új vétel az átlagárat a megmaradt darabokkal súlyozza', () => {
    const trades: Trade[] = [
      ...EXAMPLE_TRADES,
      { side: 'buy', date: '2025-07-01', quantity: d('5'), price: usd('90'), fee: usd('0') },
    ];
    expect(okValue(averageCost(trades)).amount.toFixed()).toBe('105.375');
  });
});

describe('P-02 Realized Gain és P-03 Unrealized Gain', () => {
  it('dokumentált P-02: átlagár 645 − 5 × 110.5 = 92.5; FIFO 645 − 5 × 100.5 = 142.5', () => {
    expect(okValue(realizedGain(EXAMPLE_TRADES)).amount.toFixed()).toBe('92.5');
    expect(okValue(realizedGain(EXAMPLE_TRADES, 'fifo')).amount.toFixed()).toBe('142.5');
  });
  it('dokumentált P-03: átlagár 2100 − 1657.5 = 442.5; FIFO 2100 − 1707.5 = 392.5', () => {
    expect(okValue(unrealizedGain(EXAMPLE_TRADES, usd('140'))).amount.toFixed()).toBe('442.5');
    expect(okValue(unrealizedGain(EXAMPLE_TRADES, usd('140'), 'fifo')).amount.toFixed()).toBe(
      '392.5',
    );
  });
  it.each(['average', 'fifo'] as const)(
    'ellenőrzés: realizált + nem realizált = 535 (%s)',
    (method) => {
      const total = okValue(realizedGain(EXAMPLE_TRADES, method)).amount.plus(
        okValue(unrealizedGain(EXAMPLE_TRADES, usd('140'), method)).amount,
      );
      expect(total.toFixed()).toBe('535');
    },
  );
  it('FIFO: több tételen átnyúló eladás', () => {
    const trades: Trade[] = [
      ...EXAMPLE_TRADES,
      { side: 'sell', date: '2025-07-01', quantity: d('10'), price: usd('150'), fee: usd('0') },
    ];
    // 5 db a 100.5-ös tételből + 5 db a 120.5-ösből: 1500 − (502.5 + 602.5) = 395 → összesen 142.5 + 395
    expect(okValue(realizedGain(trades, 'fifo')).amount.toFixed()).toBe('537.5');
  });
  it('veszteséges eladás negatív realizált eredményt ad; árfolyamesés negatív nem realizáltat', () => {
    const trades: Trade[] = [
      ...EXAMPLE_TRADES.slice(0, 1),
      { side: 'sell', date: '2025-02-01', quantity: d('10'), price: usd('80'), fee: usd('5') },
    ];
    expect(okValue(realizedGain(trades)).amount.toFixed()).toBe('-210');
    expect(okValue(unrealizedGain(EXAMPLE_TRADES, usd('0'))).amount.toFixed()).toBe('-1657.5');
  });
  it('P-03: hiányzó ár → MISSING_INPUT; eltérő pénznem; negatív ár', () => {
    expectFailure(unrealizedGain(EXAMPLE_TRADES, null), 'MISSING_INPUT');
    expectFailure(unrealizedGain(EXAMPLE_TRADES, eur('140')), 'CURRENCY_MISMATCH');
    expectFailure(unrealizedGain(EXAMPLE_TRADES, usd('-1')), 'INVALID_INPUT');
  });
});

describe('tranzakció-visszajátszás validálása', () => {
  const buy = EXAMPLE_TRADES[0];
  it('üres lista → MISSING_INPUT; eltérő pénznem → CURRENCY_MISMATCH', () => {
    expectFailure(replayTrades('P-02', [], 'average'), 'MISSING_INPUT');
    expectFailure(
      replayTrades('P-02', [buy, { ...buy, fee: eur('5') }], 'average'),
      'CURRENCY_MISMATCH',
    );
  });
  it('időrend, dátum, darabszám, ár, díj, túladás → INVALID_INPUT', () => {
    expectFailure(
      replayTrades('P-02', [EXAMPLE_TRADES[1], EXAMPLE_TRADES[0]], 'average'),
      'INVALID_INPUT',
    );
    expectFailure(
      replayTrades('P-02', [{ ...buy, date: '2025-02-30' }], 'average'),
      'INVALID_INPUT',
    );
    expectFailure(replayTrades('P-02', [{ ...buy, quantity: d('0') }], 'average'), 'INVALID_INPUT');
    expectFailure(replayTrades('P-02', [{ ...buy, price: usd('-1') }], 'average'), 'INVALID_INPUT');
    expectFailure(replayTrades('P-02', [{ ...buy, fee: usd('-1') }], 'average'), 'INVALID_INPUT');
    expectFailure(
      replayTrades('P-02', [buy, { ...buy, side: 'sell', quantity: d('11') }], 'fifo'),
      'INVALID_INPUT',
    );
  });
  it('szélsőséges és kerekítés: tört darabszám és sok tizedes ár köztes kerekítés nélkül', () => {
    const trades: Trade[] = [
      { side: 'buy', date: '2025-01-01', quantity: d('0.333'), price: usd('3.33'), fee: usd('0') },
      { side: 'buy', date: '2025-01-02', quantity: d('0.667'), price: usd('6.67'), fee: usd('0') },
    ];
    expect(okValue(averageCost(trades)).amount.toFixed()).toBe('5.55778');
  });
});
