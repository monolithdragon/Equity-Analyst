import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/infrastructure/db/database.types';
import type { QuotaGate } from '@/infrastructure/providers/registry';

/** A kvótafüggvény hívása nem sikerült (pl. az adatbázis nem érhető el). Az üzenet nem tartalmaz titkot. */
export class QuotaCheckError extends Error {
  constructor(public readonly providerId: string) {
    super(`consume_provider_quota failed for provider "${providerId}"`);
    this.name = 'QuotaCheckError';
  }
}

/**
 * Kvótakapu a Postgres `consume_provider_quota()` függvényével (M02b). A kliensnek a secret kulcsos
 * (service_role) kliensnek kell lennie – az `authenticated` szerepkör nem hívhatja a függvényt.
 */
export function createSupabaseQuotaGate(client: SupabaseClient<Database>): QuotaGate {
  return {
    async consume(providerId, cost) {
      const { data, error } = await client.rpc('consume_provider_quota', {
        p_provider: providerId,
        p_cost: cost,
      });
      if (error || typeof data !== 'boolean') throw new QuotaCheckError(providerId);
      return data;
    },
  };
}
