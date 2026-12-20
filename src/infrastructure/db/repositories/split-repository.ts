import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { SplitEvent } from '@/application/ports/market-data-provider';
import type { SplitRepository } from '@/application/ports/repositories';
import type { Database } from '@/infrastructure/db/database.types';
import { fromNumericRequired, RepositoryError, toNumeric } from '@/infrastructure/db/numeric';

/**
 * Felosztástörténet (`stock_splits`) és a lekérés ténye (`stock_split_checks`, M02d) – T-07-14, ADR-0019.
 * Secret kulcsos kliens (megosztott piaci adat).
 */
export function createSplitRepository(client: SupabaseClient<Database>): SplitRepository {
  return {
    async save(instrumentId, events, provenance) {
      if (events.length > 0) {
        const rows = events.map((event) => ({
          instrument_id: instrumentId,
          split_date: event.effectiveDate,
          provider_id: provenance.providerId,
          ratio_from: toNumeric(event.ratioFrom),
          ratio_to: toNumeric(event.ratioTo),
          source_ref: provenance.sourceRef ?? null,
          fetched_at: provenance.fetchedAt,
          data_quality: provenance.quality,
        }));
        const { error } = await client
          .from('stock_splits')
          .upsert(rows, { onConflict: 'instrument_id,split_date,provider_id' });
        if (error) throw new RepositoryError('stock_splits.upsert');
      }
      const { error } = await client.from('stock_split_checks').upsert(
        {
          instrument_id: instrumentId,
          provider_id: provenance.providerId,
          fetched_at: provenance.fetchedAt,
          data_quality: provenance.quality,
          split_count: events.length,
        },
        { onConflict: 'instrument_id' },
      );
      if (error) throw new RepositoryError('stock_split_checks.upsert');
    },

    async get(instrumentId) {
      const { data, error } = await client
        .from('stock_splits')
        .select('split_date, ratio_from::text, ratio_to::text')
        .eq('instrument_id', instrumentId)
        .order('split_date', { ascending: true });
      if (error) throw new RepositoryError('stock_splits.get');
      // Több forrásnál ugyanarra a napra csak egy esemény (az első).
      const byDate = new Map<string, SplitEvent>();
      for (const row of data) {
        if (!byDate.has(row.split_date)) {
          byDate.set(row.split_date, {
            effectiveDate: row.split_date,
            ratioFrom: fromNumericRequired(row.ratio_from),
            ratioTo: fromNumericRequired(row.ratio_to),
          });
        }
      }
      return [...byDate.values()];
    },

    async getFetchedAt(instrumentId) {
      const { data, error } = await client
        .from('stock_split_checks')
        .select('fetched_at')
        .eq('instrument_id', instrumentId)
        .maybeSingle();
      if (error) throw new RepositoryError('stock_split_checks.get');
      return data ? new Date(data.fetched_at).toISOString() : null;
    },
  };
}
