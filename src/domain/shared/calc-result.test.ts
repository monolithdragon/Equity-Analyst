import { describe, expect, it } from 'vitest';
import { failure, success } from './calc-result';
import { UNIT_MULTIPLE } from './unit';

describe('CalcResult', () => {
  it('success helyes alakot ad, alapértelmezés szerint üres figyelmeztetéslistával', () => {
    expect(success('S-12', '20', UNIT_MULTIPLE, { price: '100', eps: '5' })).toEqual({
      ok: true,
      formulaId: 'S-12',
      value: '20',
      unit: UNIT_MULTIPLE,
      inputs: { price: '100', eps: '5' },
      warnings: [],
    });
  });

  it('failure okkal és magyar üzenettel tér vissza; context csak ha meg van adva', () => {
    const result = failure('S-12', 'NEGATIVE_DENOMINATOR', 'Nem értelmezhető – negatív EPS', {
      eps: '-1',
    });
    expect(result).toEqual({
      ok: false,
      formulaId: 'S-12',
      reason: 'NEGATIVE_DENOMINATOR',
      messageHu: 'Nem értelmezhető – negatív EPS',
      inputs: { eps: '-1' },
    });
    expect('context' in result).toBe(false);
    expect(failure('S-12', 'MISSING_INPUT', 'Hiányzó EPS', { eps: null }, 'TTM')).toMatchObject({
      context: 'TTM',
    });
  });
});
