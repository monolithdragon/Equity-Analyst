import { describe, expect, it } from 'vitest';
import { d, expectClose, expectFailure, okValue, USD, warningCodes } from '../test-helpers';
import {
  clampForecastGrowth,
  intrinsicValuePerShare,
  marginOfSafety,
  pvOfExplicitCashFlows,
  pvOfTerminalValue,
  runDcf,
  terminalValueGordon,
} from './dcf-engine';
import { fraction, VERIFIED_FCFF } from './test-fixtures';
import type { DcfAssumptions } from './types';

describe('S-37 … S-39 a DCF lépései', () => {
  it('dokumentált S-37: CF = [110, 121, 133.1], r = 0.10 → 100 + 100 + 100 = 300', () => {
    const result = okValue(pvOfExplicitCashFlows([d('110'), d('121'), d('133.1')], d('0.10')));
    expect(result.presentValues.map((value) => value.toFixed())).toEqual(['100', '100', '100']);
    expect(result.total.toFixed()).toBe('300');
  });
  it('S-37: r ≤ 0 → INVALID_INPUT; üres vagy hiányos sor → MISSING_INPUT', () => {
    expectFailure(pvOfExplicitCashFlows([d('110')], d('0')), 'INVALID_INPUT');
    expectFailure(pvOfExplicitCashFlows([], d('0.1')), 'MISSING_INPUT');
    expectFailure(pvOfExplicitCashFlows([d('110'), null], d('0.1')), 'MISSING_INPUT');
  });
  it('dokumentált S-38: 133.1 × 1.03 / 0.07 = 1958.4714285714…; r = g = 0.03 → DISCOUNT_RATE_NOT_ABOVE_GROWTH', () => {
    expect(
      okValue(terminalValueGordon(d('133.1'), d('0.10'), d('0.03'))).eq(
        fraction('137.093', '0.07'),
      ),
    ).toBe(true);
    expectFailure(
      terminalValueGordon(d('133.1'), d('0.03'), d('0.03')),
      'DISCOUNT_RATE_NOT_ABOVE_GROWTH',
    );
    expectFailure(
      terminalValueGordon(d('133.1'), d('0.02'), d('0.03')),
      'DISCOUNT_RATE_NOT_ABOVE_GROWTH',
    );
  });
  it('S-38: CF_N ≤ 0 → NOT_MEANINGFUL; g > 0.04 → figyelmeztetés; hiányzó', () => {
    expectFailure(terminalValueGordon(d('0'), d('0.10'), d('0.03')), 'NOT_MEANINGFUL');
    expectFailure(terminalValueGordon(d('-10'), d('0.10'), d('0.03')), 'NOT_MEANINGFUL');
    expect(warningCodes(terminalValueGordon(d('100'), d('0.10'), d('0.045')))).toEqual([
      'TERMINAL_GROWTH_ABOVE_GDP',
    ]);
    expect(warningCodes(terminalValueGordon(d('100'), d('0.10'), d('0.04')))).toEqual([]);
    expectFailure(terminalValueGordon(null, d('0.10'), d('0.03')), 'MISSING_INPUT');
  });
  it('dokumentált S-39: 1958.4714… / 1.331 = 10300 / 7', () => {
    const tv = okValue(terminalValueGordon(d('133.1'), d('0.10'), d('0.03')));
    expectClose(
      okValue(pvOfTerminalValue(tv, d('0.10'), d('3'))),
      fraction('10300', '7').toFixed(),
    );
  });
  it('S-39: hibás r vagy N; hiányzó', () => {
    expectFailure(pvOfTerminalValue(d('100'), d('0'), d('3')), 'INVALID_INPUT');
    expectFailure(pvOfTerminalValue(d('100'), d('0.1'), d('0')), 'INVALID_INPUT');
    expectFailure(pvOfTerminalValue(d('100'), d('0.1'), d('2.5')), 'INVALID_INPUT');
    expectFailure(pvOfTerminalValue(null, d('0.1'), d('3')), 'MISSING_INPUT');
  });
  it('dokumentált S-43: ár 22 → 45/199; ár 44 → −109/199', () => {
    const intrinsic = fraction('199', '7');
    expectClose(okValue(marginOfSafety(intrinsic, d('22'))), fraction('45', '199').toFixed());
    expectClose(okValue(marginOfSafety(intrinsic, d('44'))), fraction('-109', '199').toFixed());
  });
  it('S-43: nem pozitív belső érték → NOT_MEANINGFUL; negatív ár → INVALID_INPUT; hiányzó', () => {
    expectFailure(marginOfSafety(d('0'), d('22')), 'NOT_MEANINGFUL');
    expectFailure(marginOfSafety(d('-5'), d('22')), 'NOT_MEANINGFUL');
    expectFailure(marginOfSafety(d('10'), d('-1')), 'INVALID_INPUT');
    expectFailure(marginOfSafety(d('10'), null), 'MISSING_INPUT');
  });
});

describe('S-40 … S-42 runDcf – ellenőrzött példa (FCFF)', () => {
  it('Σ PV = 300, EV = 12400/7, Equity = 9950/7, Intrinsic = 199/7, MoS = 45/199', () => {
    const result = runDcf(VERIFIED_FCFF);
    const value = okValue(result);
    expect(value.projectedCashFlows.map((cf) => cf.toFixed())).toEqual(['110', '121', '133.1']);
    expect(value.pvExplicit.toFixed()).toBe('300');
    expectClose(value.terminalValue, '1958.47142857142857142857');
    expectClose(value.pvTerminalValue, fraction('10300', '7').toFixed());
    expectClose(value.enterpriseValue, fraction('12400', '7').toFixed());
    expectClose(value.equityValue, fraction('9950', '7').toFixed());
    expectClose(value.intrinsicPerShare, fraction('199', '7').toFixed());
    expectClose(value.marginOfSafety, fraction('45', '199').toFixed());
    expect(result).toMatchObject({
      formulaId: 'S-42',
      unit: { kind: 'money_per_share', currency: 'USD' },
    });
    // PV_TV / EV = 10300 / 12400 ≈ 0.83 > 0.75
    expectClose(value.terminalValueShare, fraction('10300', '12400').toFixed());
    expect(warningCodes(result)).toEqual(['TERMINAL_VALUE_DOMINATES']);
  });
  it('FCFE: a jelenérték közvetlenül a saját tőke értéke, nincs nettóadósság-levonás és EV', () => {
    const fcfe: DcfAssumptions = { ...VERIFIED_FCFF, method: 'fcfe' };
    const value = okValue(runDcf(fcfe));
    expect(value.enterpriseValue).toBeNull();
    expectClose(value.equityValue, fraction('12400', '7').toFixed());
    expectClose(value.intrinsicPerShare, fraction('248', '7').toFixed());
  });
  it('egyszerűsített FCF: a választott kezelés szerint, mindig közelítés-figyelmeztetéssel', () => {
    const asFcff = runDcf({
      ...VERIFIED_FCFF,
      method: 'simplified_fcf',
      simplifiedTreatment: 'as_fcff',
    });
    expectClose(okValue(asFcff).intrinsicPerShare, fraction('199', '7').toFixed());
    expect(warningCodes(asFcff)[0]).toBe('SIMPLIFIED_FCF_APPROXIMATION');
    const asFcfe = runDcf({
      ...VERIFIED_FCFF,
      method: 'simplified_fcf',
      simplifiedTreatment: 'as_fcfe',
    });
    expect(okValue(asFcfe).enterpriseValue).toBeNull();
  });
  it('híd: kisebbségi részesedés, elsőbbségi tőke, nem működési eszközök; nem közölt → ASSUMED_ZERO', () => {
    const bridged = okValue(
      runDcf({
        ...VERIFIED_FCFF,
        minorityInterest: d('50'),
        preferredEquity: d('25'),
        nonOperatingAssets: d('75'),
      }),
    );
    expectClose(bridged.equityValue, fraction('9950', '7').toFixed());
    expect(warningCodes(runDcf({ ...VERIFIED_FCFF, minorityInterest: null }))).toContain(
      'ASSUMED_ZERO',
    );
  });
  it('ár nélkül nincs biztonsági sáv; nem pozitív saját tőke → figyelmeztetés, MoS null', () => {
    expect(okValue(runDcf({ ...VERIFIED_FCFF, currentPrice: null })).marginOfSafety).toBeNull();
    const negative = runDcf({ ...VERIFIED_FCFF, netDebt: d('5000') });
    expect(okValue(negative).marginOfSafety).toBeNull();
    expect(warningCodes(negative)).toContain('NON_POSITIVE_EQUITY_VALUE');
  });
  it('validálás (5.4): hiányzó tételek listája; nincs belső érték', () => {
    const result = runDcf({
      ...VERIFIED_FCFF,
      baseCashFlow: null,
      netDebt: null,
      growthRates: [d('0.1'), null],
    });
    expect(result).toMatchObject({ ok: false, reason: 'MISSING_INPUT' });
    expect(!result.ok && result.messageHu).toContain('baseCashFlow, growthRate_1');
    expect(!result.ok && result.messageHu).toContain('netDebt');
    // FCFE-nél nincs nettóadósság-híd, így a nettó adósság nem kötelező bemenet.
    const fcfe: DcfAssumptions = {
      method: 'fcfe',
      currency: USD,
      baseCashFlow: d('100'),
      growthRates: [d('0.1')],
      discountRate: d('0.1'),
      terminalGrowth: d('0.03'),
      dilutedShares: d('50'),
      currentPrice: null,
    };
    expect(runDcf(fcfe).ok).toBe(true);
  });
  it('validálás (5.4): r ≤ 0 vagy r > 0.5, részvényszám ≤ 0, növekedés ≤ −1, negatív ár, hossz → INVALID_INPUT', () => {
    expectFailure(runDcf({ ...VERIFIED_FCFF, discountRate: d('0') }), 'INVALID_INPUT');
    expectFailure(runDcf({ ...VERIFIED_FCFF, discountRate: d('0.51') }), 'INVALID_INPUT');
    expectFailure(runDcf({ ...VERIFIED_FCFF, dilutedShares: d('0') }), 'INVALID_INPUT');
    expectFailure(runDcf({ ...VERIFIED_FCFF, growthRates: [d('-1')] }), 'INVALID_INPUT');
    expectFailure(runDcf({ ...VERIFIED_FCFF, currentPrice: d('-1') }), 'INVALID_INPUT');
    expectFailure(runDcf({ ...VERIFIED_FCFF, growthRates: [] }), 'INVALID_INPUT');
    expectFailure(
      runDcf({ ...VERIFIED_FCFF, growthRates: Array.from({ length: 11 }, () => d('0.05')) }),
      'INVALID_INPUT',
    );
  });
  it('validálás (5.4): r ≤ g → DISCOUNT_RATE_NOT_ABOVE_GROWTH; CF_N ≤ 0 → NOT_MEANINGFUL', () => {
    expectFailure(
      runDcf({ ...VERIFIED_FCFF, discountRate: d('0.03') }),
      'DISCOUNT_RATE_NOT_ABOVE_GROWTH',
    );
    expectFailure(runDcf({ ...VERIFIED_FCFF, baseCashFlow: d('-100') }), 'NOT_MEANINGFUL');
  });
  it('nem domináns terminális érték esetén nincs figyelmeztetés', () => {
    const shortHorizon = runDcf({
      ...VERIFIED_FCFF,
      discountRate: d('0.30'),
      terminalGrowth: d('0'),
    });
    expect(warningCodes(shortHorizon)).toEqual([]);
  });
  it('intrinsicValuePerShare: csak a belső érték, a hibát továbbadja', () => {
    expectClose(okValue(intrinsicValuePerShare(VERIFIED_FCFF)), fraction('199', '7').toFixed());
    expectFailure(
      intrinsicValuePerShare({ ...VERIFIED_FCFF, discountRate: null }),
      'MISSING_INPUT',
    );
  });
});

describe('5.2 alapértelmezett növekedés szorítása', () => {
  it.each([
    ['0.12', '0.12', false],
    ['0.40', '0.25', true],
    ['-0.30', '-0.1', true],
  ])('%s → %s (szorítva: %s)', (input, expected, clamped) => {
    const result = clampForecastGrowth(d(input));
    expect(result.growthRate.toFixed()).toBe(expected);
    expect(result.clamped).toBe(clamped);
    expect(result.warnings.map((item) => item.code)).toEqual(
      clamped ? ['GROWTH_RATE_CLAMPED'] : [],
    );
  });
});
