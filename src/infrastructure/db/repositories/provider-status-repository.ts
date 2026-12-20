import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ProviderLogEvent, ProviderStatusRepository } from '@/application/ports/repositories';
import type { Database } from '@/infrastructure/db/database.types';
import { RepositoryError } from '@/infrastructure/db/numeric';

/** Ennyi legutóbbi naplósorból keressük szolgáltatónként az utolsó sikert és hibát (a napló 90 napig él). */
export const RECENT_LOG_LIMIT = 1000;
const OK_STATUSES = new Set(['success', 'skipped_fresh']);

/**
 * `data_providers` + `provider_quota_usage` + `data_update_logs` olvasása az állapotkártyához. Az üzemeltetési
 * táblákat csak a secret kulcsos (service_role) kliens éri el (az `authenticated` szerepkör nem – M02).
 */
export function createProviderStatusRepository(
  client: SupabaseClient<Database>,
): ProviderStatusRepository {
  return {
    async listProviders() {
      const { data, error } = await client
        .from('data_providers')
        .select('id, name, requires_api_key, is_enabled, daily_limit, per_minute_limit')
        .order('priority');
      if (error) throw new RepositoryError('data_providers.list');
      return data.map((row) => ({
        id: row.id,
        name: row.name,
        requiresApiKey: row.requires_api_key,
        isEnabled: row.is_enabled,
        dailyLimit: row.daily_limit,
        perMinuteLimit: row.per_minute_limit,
      }));
    },

    async getDailyUsage(dayStart) {
      const { data, error } = await client
        .from('provider_quota_usage')
        .select('provider_id, used')
        .eq('window_type', 'day')
        .eq('window_start', dayStart);
      if (error) throw new RepositoryError('provider_quota_usage.daily');
      return Object.fromEntries(data.map((row) => [row.provider_id, row.used]));
    },

    async getLastEvents() {
      const { data, error } = await client
        .from('data_update_logs')
        .select('provider_id, status, error_code, http_status, requested_at')
        .order('requested_at', { ascending: false })
        .limit(RECENT_LOG_LIMIT);
      if (error) throw new RepositoryError('data_update_logs.lastEvents');
      const result: Record<
        string,
        { lastSuccess: ProviderLogEvent | null; lastError: ProviderLogEvent | null }
      > = {};
      for (const row of data) {
        const entry = (result[row.provider_id] ??= { lastSuccess: null, lastError: null });
        const event: ProviderLogEvent = {
          providerId: row.provider_id,
          status: row.status,
          errorCode: row.error_code,
          httpStatus: row.http_status,
          requestedAt: new Date(row.requested_at).toISOString(),
        };
        // A sorok időrendben csökkenők: az első találat a legutóbbi.
        if (OK_STATUSES.has(row.status)) entry.lastSuccess ??= event;
        else entry.lastError ??= event;
      }
      return result;
    },
  };
}
