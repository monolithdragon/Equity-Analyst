import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import type { Database } from '@/infrastructure/db/database.types';
import { createSupabaseQuotaGate, QuotaCheckError } from './provider-quota';

function fakeClient(response: { data: unknown; error: unknown }) {
  const rpc = vi.fn(async () => response);
  return { client: { rpc } as unknown as SupabaseClient<Database>, rpc };
}

describe('createSupabaseQuotaGate', () => {
  it('a consume_provider_quota függvényt hívja a szolgáltatóval és a költséggel', async () => {
    const { client, rpc } = fakeClient({ data: true, error: null });
    await expect(createSupabaseQuotaGate(client).consume('alpha_vantage', 2)).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith('consume_provider_quota', {
      p_provider: 'alpha_vantage',
      p_cost: 2,
    });
  });

  it('false válasz → false (a keret kimerült)', async () => {
    const { client } = fakeClient({ data: false, error: null });
    await expect(createSupabaseQuotaGate(client).consume('fmp', 1)).resolves.toBe(false);
  });

  it('adatbázishiba vagy nem logikai válasz → QuotaCheckError (titok nélküli üzenettel)', async () => {
    const failing = fakeClient({ data: null, error: { message: 'permission denied' } });
    await expect(createSupabaseQuotaGate(failing.client).consume('fmp', 1)).rejects.toBeInstanceOf(
      QuotaCheckError,
    );
    const odd = fakeClient({ data: 'yes', error: null });
    await expect(createSupabaseQuotaGate(odd.client).consume('fmp', 1)).rejects.toThrow(
      'consume_provider_quota failed for provider "fmp"',
    );
  });
});
