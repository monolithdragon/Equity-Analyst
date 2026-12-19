import { describe, expect, it } from 'vitest';
import { d, eur, expectClose, expectFailure, okValue, usd } from '../test-helpers';
import {
  dailyChange,
  netDividend,
  simpleTotalReturn,
  timeWeightedReturn,
  xirr,
} from './performance';

describe('P-05 Simple Total Return', () => {
  const base = {
    unrealizedGain: usd('442.5'),
    realizedGain: usd('92.5'),
    netDividends: usd('20'),
    standaloneFees: usd('0'),
    totalBuyOutflow: usd('2210'),
  };
  it('dokumentált: 442.5 + 92.5 + 20 − 0 = 555; 555 / 2210 = 0.2511312217…', () => {
    const result = okValue(simpleTotalReturn(base));
    expect(result.totalGain.amount.toFixed()).toBe('555');
    expectClose(result.totalReturnPct, '0.251131221719457');
  });
  it('díjak levonása; veszteség; hibás és hiányzó bemenet', () => {
    expect(
      okValue(simpleTotalReturn({ ...base, standaloneFees: usd('55') })).totalGain.amount.toFixed(),
    ).toBe('500');
    expect(
      okValue(
        simpleTotalReturn({ ...base, unrealizedGain: usd('-1000') }),
      ).totalGain.amount.toFixed(),
    ).toBe('-887.5');
    expectFailure(simpleTotalReturn({ ...base, standaloneFees: usd('-1') }), 'INVALID_INPUT');
    expectFailure(simpleTotalReturn({ ...base, totalBuyOutflow: usd('0') }), 'ZERO_DENOMINATOR');
    expectFailure(simpleTotalReturn({ ...base, netDividends: null }), 'MISSING_INPUT');
    expectFailure(simpleTotalReturn({ ...base, netDividends: eur('20') }), 'CURRENCY_MISMATCH');
  });
});

describe('P-06 Net Dividend', () => {
  it('dokumentált: 25 × (1 − 0.15) = 21.25; tényleges összeggel is', () => {
    expect(
      okValue(netDividend(usd('25'), { kind: 'rate', rate: d('0.15') })).amount.toFixed(),
    ).toBe('21.25');
    expect(
      okValue(netDividend(usd('25'), { kind: 'amount', amount: usd('3.75') })).amount.toFixed(),
    ).toBe('21.25');
    expect(okValue(netDividend(usd('25'), { kind: 'rate', rate: d('0') })).amount.toFixed()).toBe(
      '25',
    );
  });
  it('hibás kulcs vagy összeg; negatív bruttó; hiányzó; eltérő pénznem', () => {
    expectFailure(netDividend(usd('25'), { kind: 'rate', rate: d('1.5') }), 'INVALID_INPUT');
    expectFailure(netDividend(usd('25'), { kind: 'amount', amount: usd('30') }), 'INVALID_INPUT');
    expectFailure(netDividend(usd('25'), { kind: 'amount', amount: usd('-1') }), 'INVALID_INPUT');
    expectFailure(netDividend(usd('-25'), { kind: 'rate', rate: d('0.15') }), 'INVALID_INPUT');
    expectFailure(netDividend(usd('25'), null), 'MISSING_INPUT');
    expectFailure(
      netDividend(usd('25'), { kind: 'amount', amount: eur('1') }),
      'CURRENCY_MISMATCH',
    );
  });
});

describe('P-07 Daily Change', () => {
  it('dokumentált: 15 × (140 − 138) = 30; 30 / 2070 = 0.0144927536…', () => {
    const result = okValue(
      dailyChange([{ quantity: d('15'), price: usd('140'), previousClose: usd('138') }]),
    );
    expect(result.change.amount.toFixed()).toBe('30');
    expectClose(result.changePct, '0.0144927536231884');
  });
  it('több pozíció, esés; nulla előző érték → ZERO_DENOMINATOR', () => {
    const result = okValue(
      dailyChange([
        { quantity: d('15'), price: usd('140'), previousClose: usd('138') },
        { quantity: d('10'), price: usd('45'), previousClose: usd('50') },
      ]),
    );
    expect(result.change.amount.toFixed()).toBe('-20');
    expectFailure(
      dailyChange([{ quantity: d('0'), price: usd('1'), previousClose: usd('1') }]),
      'ZERO_DENOMINATOR',
    );
  });
  it('hiányzó, üres, negatív, eltérő pénznem', () => {
    expectFailure(
      dailyChange([{ quantity: d('1'), price: null, previousClose: usd('1') }]),
      'MISSING_INPUT',
    );
    expectFailure(dailyChange([]), 'MISSING_INPUT');
    expectFailure(
      dailyChange([{ quantity: d('-1'), price: usd('1'), previousClose: usd('1') }]),
      'INVALID_INPUT',
    );
    expectFailure(
      dailyChange([{ quantity: d('1'), price: usd('1'), previousClose: eur('1') }]),
      'CURRENCY_MISMATCH',
    );
  });
});

describe('P-10 Time-Weighted Return', () => {
  it('dokumentált: 10000 → 11000, majd +5000 befizetés → 17600 → r1 = r2 = 0.1, TWR = 0.21', () => {
    const result = okValue(
      timeWeightedReturn([
        { startValue: usd('10000'), cashFlow: usd('0'), endValue: usd('11000') },
        { startValue: usd('11000'), cashFlow: usd('5000'), endValue: usd('17600') },
      ]),
    );
    expect(result.subperiodReturns.map((value) => value.toFixed())).toEqual(['0.1', '0.1']);
    expect(result.twr.toFixed()).toBe('0.21');
  });
  it('kivét; teljes veszteség; hibás, hiányzó, üres, eltérő pénznem', () => {
    const withdrawal = okValue(
      timeWeightedReturn([
        { startValue: usd('10000'), cashFlow: usd('-2000'), endValue: usd('8800') },
      ]),
    );
    expect(withdrawal.twr.toFixed()).toBe('0.1');
    expect(
      okValue(
        timeWeightedReturn([{ startValue: usd('100'), cashFlow: usd('0'), endValue: usd('0') }]),
      ).twr.toFixed(),
    ).toBe('-1');
    expectFailure(
      timeWeightedReturn([{ startValue: usd('100'), cashFlow: usd('-100'), endValue: usd('0') }]),
      'INVALID_INPUT',
    );
    expectFailure(
      timeWeightedReturn([{ startValue: usd('100'), cashFlow: usd('0'), endValue: usd('-1') }]),
      'INVALID_INPUT',
    );
    expectFailure(
      timeWeightedReturn([{ startValue: usd('-100'), cashFlow: usd('500'), endValue: usd('1') }]),
      'INVALID_INPUT',
    );
    expectFailure(
      timeWeightedReturn([{ startValue: usd('100'), cashFlow: null, endValue: usd('110') }]),
      'MISSING_INPUT',
    );
    expectFailure(timeWeightedReturn([]), 'MISSING_INPUT');
    expectFailure(
      timeWeightedReturn([{ startValue: usd('100'), cashFlow: eur('0'), endValue: usd('110') }]),
      'CURRENCY_MISMATCH',
    );
  });
});

describe('P-11 XIRR', () => {
  it('dokumentált: −10000 @ 2025-01-01, +11000 @ 2026-01-01 (365 nap) → 0.1', () => {
    const result = xirr([
      { date: '2025-01-01', amount: usd('-10000') },
      { date: '2026-01-01', amount: usd('11000') },
    ]);
    expectClose(okValue(result), '0.1');
  });
  it('több pénzáram, sorrendtől független kezdőnap; negatív hozam', () => {
    const flows = [
      { date: '2025-07-01', amount: usd('-5000') },
      { date: '2025-01-01', amount: usd('-10000') },
      { date: '2026-01-01', amount: usd('16000') },
    ];
    const rate = okValue(xirr(flows));
    // Ellenőrzés: a talált rátával a nettó jelenérték ≈ 0.
    const npv = flows.reduce((sum, flow) => {
      const days =
        (Date.parse(`${flow.date}T00:00:00Z`) - Date.parse('2025-01-01T00:00:00Z')) / 86_400_000;
      return sum.plus(flow.amount.amount.div(rate.plus(1).pow(d(String(days)).div(365))));
    }, d('0'));
    expect(npv.abs().lt(d('0.000001'))).toBe(true);
    expectClose(
      okValue(
        xirr([
          { date: '2025-01-01', amount: usd('-100') },
          { date: '2026-01-01', amount: usd('80') },
        ]),
      ),
      '-0.2',
    );
  });
  it('a felezéses tartalék ugyanazt az eredményt adja (Newton kikapcsolva)', () => {
    const result = xirr(
      [
        { date: '2025-01-01', amount: usd('-10000') },
        { date: '2026-01-01', amount: usd('11000') },
      ],
      { maxNewtonIterations: 0 },
    );
    expectClose(okValue(result), '0.1', '1e-9');
  });
  it('ha a Newton −100% alá ugrik (kezdőérték 5), a felezés megoldja', () => {
    const result = xirr(
      [
        { date: '2025-01-01', amount: usd('-10000') },
        { date: '2026-01-01', amount: usd('11000') },
      ],
      { guess: d('5') },
    );
    expectClose(okValue(result), '0.1', '1e-9');
  });
  it('nincs előjelváltás vagy < 2 pénzáram → INVALID_INPUT; nincs megoldás a tartományban → NO_CONVERGENCE', () => {
    expectFailure(
      xirr([
        { date: '2025-01-01', amount: usd('100') },
        { date: '2026-01-01', amount: usd('100') },
      ]),
      'INVALID_INPUT',
    );
    expectFailure(xirr([{ date: '2025-01-01', amount: usd('-100') }]), 'INVALID_INPUT');
    expectFailure(
      xirr([
        { date: '2025-01-01', amount: usd('-1') },
        { date: '2025-01-02', amount: usd('1000000') },
      ]),
      'NO_CONVERGENCE',
    );
    // Minden pénzáram ugyanazon a napon: a derivált 0, és az f(x) konstans – nincs megoldás.
    expectFailure(
      xirr([
        { date: '2025-01-01', amount: usd('-1') },
        { date: '2025-01-01', amount: usd('2') },
      ]),
      'NO_CONVERGENCE',
    );
  });
  it('hibás dátum; eltérő pénznem', () => {
    expectFailure(
      xirr([
        { date: '2025-13-01', amount: usd('-1') },
        { date: '2026-01-01', amount: usd('2') },
      ]),
      'INVALID_INPUT',
    );
    expectFailure(
      xirr([
        { date: '2025-01-01', amount: usd('-1') },
        { date: '2026-01-01', amount: eur('2') },
      ]),
      'CURRENCY_MISMATCH',
    );
  });
});
