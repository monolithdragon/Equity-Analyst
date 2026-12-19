import { describe, expect, it } from 'vitest';
import { d, expectFailure, okValue } from '../test-helpers';
import { ownershipPercentage } from './ownership';

describe('S-01 Ownership Percentage', () => {
  it('dokumentált: 500 / 2000000 = 0.00025', () => {
    expect(okValue(ownershipPercentage(d('500'), d('2000000'))).toFixed()).toBe('0.00025');
  });
  it('nulla birtok → 0; nulla részvényszám → ZERO_DENOMINATOR', () => {
    expect(okValue(ownershipPercentage(d('0'), d('100'))).toFixed()).toBe('0');
    expectFailure(ownershipPercentage(d('1'), d('0')), 'ZERO_DENOMINATOR');
  });
  it('negatív darabszám és több mint 100% → INVALID_INPUT; hiányzó → MISSING_INPUT', () => {
    expectFailure(ownershipPercentage(d('-1'), d('100')), 'INVALID_INPUT');
    expectFailure(ownershipPercentage(d('1'), d('-100')), 'INVALID_INPUT');
    expectFailure(ownershipPercentage(d('101'), d('100')), 'INVALID_INPUT');
    expectFailure(ownershipPercentage(null, d('100')), 'MISSING_INPUT');
  });
  it('szélsőséges: 1 részvény 10 milliárdból', () => {
    expect(okValue(ownershipPercentage(d('1'), d('10000000000'))).toFixed()).toBe('0.0000000001');
  });
});
