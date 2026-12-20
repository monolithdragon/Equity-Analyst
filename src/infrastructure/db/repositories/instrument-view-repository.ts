import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { InstrumentViewRepository } from '@/application/ports/repositories';
import type { Database } from '@/infrastructure/db/database.types';
import { RepositoryError } from '@/infrastructure/db/numeric';

/**
 * `instrument_views` – a felhasználó saját megnyitási előzménye. A kliens a FELHASZNÁLÓ munkamenetével jön létre
 * (`createSupabaseServerClient`), így az RLS érvényes: más felhasználó sorait sem olvasni, sem írni nem lehet.
 */
export function createInstrumentViewRepository(
  client: SupabaseClient<Database>,
): InstrumentViewRepository {
  return {
    /**
     * Előbb frissít (a felhasználónak csak a `last_viewed_at` oszlopra van UPDATE joga – a PostgREST upsertje minden
     * oszlopot frissítene), és ha nincs még sor, beszúr. Párhuzamos első megnyitásnál a beszúrás ütközhet (23505) →
     * ilyenkor a másik kérés már létrehozta, egy újabb frissítés elég.
     */
    async recordView(userId, instrumentId, viewedAt) {
      const update = () =>
        client
          .from('instrument_views')
          .update({ last_viewed_at: viewedAt })
          .eq('user_id', userId)
          .eq('instrument_id', instrumentId)
          .select('instrument_id');
      const updated = await update();
      if (updated.error) throw new RepositoryError('instrument_views.update');
      if (updated.data.length > 0) return;
      const inserted = await client
        .from('instrument_views')
        .insert({ user_id: userId, instrument_id: instrumentId, last_viewed_at: viewedAt });
      if (!inserted.error) return;
      if (inserted.error.code !== '23505') throw new RepositoryError('instrument_views.insert');
      const retried = await update();
      if (retried.error) throw new RepositoryError('instrument_views.update');
    },

    async listRecent(userId, limit) {
      if (limit < 1) return [];
      const { data, error } = await client
        .from('instrument_views')
        .select('instrument_id, last_viewed_at')
        .eq('user_id', userId)
        .order('last_viewed_at', { ascending: false })
        .limit(limit);
      if (error) throw new RepositoryError('instrument_views.listRecent');
      return data.map((row) => ({
        instrumentId: row.instrument_id,
        lastViewedAt: new Date(row.last_viewed_at).toISOString(),
      }));
    },
  };
}
