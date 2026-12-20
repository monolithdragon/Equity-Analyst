import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/infrastructure/db/database.types';
import type { UpdateLogEntry, UpdateLogSink } from '@/infrastructure/providers/registry';

type UpdateLogInsert = Database['public']['Tables']['data_update_logs']['Insert'];

export class UpdateLogWriteError extends Error {
  constructor() {
    super('data_update_logs insert failed');
    this.name = 'UpdateLogWriteError';
  }
}

/** Naplósor → adatbázissor (a `requested_at` alapértelmezése az adatbázis `now()`-ja). */
export function toUpdateLogRow(entry: UpdateLogEntry): UpdateLogInsert {
  return {
    provider_id: entry.providerId,
    capability: entry.capability,
    operation: entry.operation,
    instrument_id: entry.instrumentId,
    listing_id: entry.listingId,
    status: entry.status,
    http_status: entry.httpStatus,
    error_code: entry.errorCode,
    message: entry.message,
    duration_ms: entry.durationMs,
  };
}

/** A `data_update_logs` írója. Csak secret kulcsos (service_role) klienssel működik. */
export function createSupabaseUpdateLogSink(client: SupabaseClient<Database>): UpdateLogSink {
  return {
    async write(entry) {
      const { error } = await client.from('data_update_logs').insert(toUpdateLogRow(entry));
      if (error) throw new UpdateLogWriteError();
    },
  };
}
