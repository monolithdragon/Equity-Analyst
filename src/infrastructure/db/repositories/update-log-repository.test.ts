import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import type { Database } from '@/infrastructure/db/database.types';
import type { UpdateLogEntry } from '@/infrastructure/providers/registry';
import {
  createSupabaseUpdateLogSink,
  toUpdateLogRow,
  UpdateLogWriteError,
} from './update-log-repository';

const ENTRY: UpdateLogEntry = {
  providerId: 'frankfurter',
  capability: 'fx',
  operation: 'getRates',
  instrumentId: null,
  listingId: null,
  status: 'success',
  httpStatus: null,
  errorCode: null,
  message: null,
  durationMs: 130,
};

function fakeClient(error: unknown) {
  const insert = vi.fn(async () => ({ error }));
  const from = vi.fn(() => ({ insert }));
  return { client: { from } as unknown as SupabaseClient<Database>, from, insert };
}

describe('update-log-repository', () => {
  it('toUpdateLogRow: snake_case oszlopnevek, a requested_at az adatbázisé', () => {
    expect(
      toUpdateLogRow({ ...ENTRY, listingId: 'l-1', httpStatus: 429, errorCode: 'RATE_LIMITED' }),
    ).toEqual({
      provider_id: 'frankfurter',
      capability: 'fx',
      operation: 'getRates',
      instrument_id: null,
      listing_id: 'l-1',
      status: 'success',
      http_status: 429,
      error_code: 'RATE_LIMITED',
      message: null,
      duration_ms: 130,
    });
  });

  it('a data_update_logs táblába ír', async () => {
    const { client, from, insert } = fakeClient(null);
    await createSupabaseUpdateLogSink(client).write(ENTRY);
    expect(from).toHaveBeenCalledWith('data_update_logs');
    expect(insert).toHaveBeenCalledWith(toUpdateLogRow(ENTRY));
  });

  it('írási hibánál UpdateLogWriteError-t dob (a registry ezt elnyeli)', async () => {
    const { client } = fakeClient({ message: 'violates check constraint' });
    await expect(createSupabaseUpdateLogSink(client).write(ENTRY)).rejects.toBeInstanceOf(
      UpdateLogWriteError,
    );
  });
});
