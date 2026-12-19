import { describe, expect, it } from 'vitest';
import { d, expectClose, expectFailure, okValue } from '../test-helpers';
import {
  annualizedVolatility,
  drawdownSeries,
  maxDrawdown,
  mean,
  sampleStandardDeviation,
} from './statistics';

const list = (...values: string[]) => values.map(d);

describe('alap statisztika', () => {
  it('átlag és mintabeli szórás', () => {
    expect(mean(list('1', '2', '3')).toFixed()).toBe('2');
    expectClose(
      sampleStandardDeviation(list('0.001', '-0.002', '0.0015', '-0.0005')),
      '0.00158113883008419',
    );
  });
  it('a szóráshoz legalább 2 érték kell (programozási hiba)', () => {
    expect(() => sampleStandardDeviation(list('1'))).toThrow(RangeError);
  });
});

describe('X-12 / P-13 Annualized Volatility', () => {
  it('dokumentált: havi [0.02, −0.01, 0.03, 0.00] → 0.0632455532…', () => {
    expectClose(
      okValue(annualizedVolatility(list('0.02', '-0.01', '0.03', '0.00'), d('12'))),
      '0.0632455532033676',
    );
  });
  it('P-13 ugyanazzal a számítással', () => {
    expect(annualizedVolatility(list('0.01', '0.02', '0.03'), d('12'), 'P-13')).toMatchObject({
      ok: true,
      formulaId: 'P-13',
    });
  });
  it('nulla szórás: azonos hozamok → 0', () => {
    expect(okValue(annualizedVolatility(list('0.01', '0.01', '0.01'), d('252'))).toFixed()).toBe(
      '0',
    );
  });
  it('< 3 periódus vagy nem pozitív k → INVALID_INPUT; hiányzó → MISSING_INPUT', () => {
    expectFailure(annualizedVolatility(list('0.01', '0.02'), d('12')), 'INVALID_INPUT');
    expectFailure(annualizedVolatility(list('0.01', '0.02', '0.03'), d('0')), 'INVALID_INPUT');
    expectFailure(annualizedVolatility([d('0.01'), null, d('0.03')], d('12')), 'MISSING_INPUT');
    expectFailure(annualizedVolatility(list('0.01', '0.02', '0.03'), null), 'MISSING_INPUT');
  });
  it('szélsőséges: negatív és nagy hozamok napi évesítéssel', () => {
    expectClose(
      okValue(annualizedVolatility(list('-0.5', '0.5', '-0.5', '0.5'), d('252'))),
      '9.16515138991168',
    );
  });
});

describe('E-04 / P-12 Drawdown', () => {
  it('dokumentált: [100, 120, 90, 110, 130, 104] → DD-sor és MDD = −0.25', () => {
    const series = okValue(drawdownSeries(list('100', '120', '90', '110', '130', '104')));
    expect(series.map((value) => value.toDecimalPlaces(12).toFixed())).toEqual([
      '0',
      '0',
      '-0.25',
      '-0.083333333333',
      '0',
      '-0.2',
    ]);
    expect(okValue(maxDrawdown(list('100', '120', '90', '110', '130', '104'))).toFixed()).toBe(
      '-0.25',
    );
  });
  it('dokumentált P-12: TWR-index [1.00, 1.10, 0.99, 1.21] → −0.1', () => {
    expect(okValue(maxDrawdown(list('1.00', '1.10', '0.99', '1.21'), 'P-12')).toFixed()).toBe(
      '-0.1',
    );
  });
  it('folyamatosan emelkedő sor → MDD = 0', () => {
    expect(okValue(maxDrawdown(list('1', '2', '3'))).toFixed()).toBe('0');
  });
  it('nulla / negatív érték vagy < 2 pont → INVALID_INPUT; hiányzó → MISSING_INPUT', () => {
    expectFailure(drawdownSeries(list('100', '0')), 'INVALID_INPUT');
    expectFailure(drawdownSeries(list('100', '-5')), 'INVALID_INPUT');
    expectFailure(drawdownSeries(list('100')), 'INVALID_INPUT');
    expectFailure(maxDrawdown([d('100'), null]), 'MISSING_INPUT');
  });
  it('szélsőséges: majdnem teljes visszaesés', () => {
    expect(okValue(maxDrawdown(list('1000000', '0.000001'))).toFixed()).toBe('-0.999999999999');
  });
});
