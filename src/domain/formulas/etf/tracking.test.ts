import { describe, expect, it } from 'vitest';
import { d, expectClose, expectFailure, okValue } from '../test-helpers';
import { trackingDifference, trackingError } from './tracking';

const list = (...values: string[]) => values.map(d);

describe('E-21 Tracking Difference és E-22 Tracking Error', () => {
  it('dokumentált E-21: 0.071 − 0.075 = −0.004', () => {
    expect(okValue(trackingDifference(d('0.071'), d('0.075'))).toFixed()).toBe('-0.004');
    expect(okValue(trackingDifference(d('0.05'), d('0.05'))).toFixed()).toBe('0');
    expectFailure(trackingDifference(d('-1.5'), d('0.05')), 'INVALID_INPUT');
    expectFailure(trackingDifference(null, d('0.05')), 'MISSING_INPUT');
  });
  it('dokumentált E-22: havi különbségek [0.001, −0.002, 0.0015, −0.0005] → TE = 0.0054772255…', () => {
    const etf = list('0.011', '0.008', '0.0115', '0.0095');
    const benchmark = list('0.01', '0.01', '0.01', '0.01');
    expectClose(okValue(trackingError(etf, benchmark, d('12'))), '0.00547722557505166');
  });
  it('E-22: tökéletes követés → 0; < 3 periódus, eltérő hossz, hibás k, hiányzó', () => {
    expect(
      okValue(
        trackingError(list('0.01', '0.02', '0.03'), list('0.01', '0.02', '0.03'), d('252')),
      ).toFixed(),
    ).toBe('0');
    expectFailure(
      trackingError(list('0.01', '0.02'), list('0.01', '0.02'), d('12')),
      'INVALID_INPUT',
    );
    expectFailure(
      trackingError(list('0.01', '0.02', '0.03'), list('0.01', '0.02'), d('12')),
      'PERIOD_MISMATCH',
    );
    expectFailure(
      trackingError(list('0.01', '0.02', '0.03'), list('0.01', '0.02', '0.03'), d('0')),
      'INVALID_INPUT',
    );
    expectFailure(
      trackingError([d('0.01'), null, d('0.03')], list('0.01', '0.02', '0.03'), d('12')),
      'MISSING_INPUT',
    );
  });
});
