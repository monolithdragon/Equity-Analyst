import { describe, expect, it } from 'vitest';
import { actualDataPoint, isMissing, missingDataPoint, type Provenance } from './data-point';
import { UNIT_RATIO } from './unit';

const provenance: Provenance = {
  providerId: 'sec_edgar',
  sourceRef: '0000320193-26-000010',
  fetchedAt: '2026-12-19T10:00:00.000Z',
  asOf: '2026-09-27',
  delay: 'periodic',
  quality: 'A',
};

describe('DataPoint', () => {
  it('a hiányzó adat értéke null, nem 0', () => {
    const point = missingDataPoint(UNIT_RATIO, provenance);
    expect(point.value).toBeNull();
    expect(point.status).toBe('missing');
    expect(isMissing(point)).toBe(true);
  });

  it('a tényleges adat megtartja az értéket és a forrást', () => {
    const point = actualDataPoint('0.25', UNIT_RATIO, provenance);
    expect(point).toMatchObject({ value: '0.25', status: 'actual', provenance });
    expect(isMissing(point)).toBe(false);
  });
});
