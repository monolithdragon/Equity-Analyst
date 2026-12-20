import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isKnownProviderId, PROVIDER_CAPABILITIES, PROVIDER_IDS } from './provider-catalog';

const MIGRATION = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261219175555_market_data.sql'),
  'utf8',
);

describe('provider-catalog', () => {
  it('minden szolgáltató-azonosító szerepel az M02 referenciaadatában', () => {
    for (const id of PROVIDER_IDS) {
      expect(MIGRATION).toContain(`('${id}', '`);
    }
  });

  it('a képességlista megegyezik az M02 CHECK-megszorításával', () => {
    const check = /capabilities <@ array\[([^\]]+)\]/.exec(MIGRATION)?.[1] ?? '';
    const fromSql = [...check.matchAll(/'([a-z_]+)'/g)].map((match) => match[1]);
    expect(fromSql).toEqual([...PROVIDER_CAPABILITIES]);
  });

  it('isKnownProviderId', () => {
    expect(isKnownProviderId('alpha_vantage')).toBe(true);
    expect(isKnownProviderId('yahoo')).toBe(false);
  });
});
