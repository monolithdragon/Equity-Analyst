import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/infrastructure/db/database.types';
import {
  isKnownProviderId,
  type KnownProviderId,
} from '@/infrastructure/providers/provider-catalog';

/** Szolgáltatónként: szolgáltatói tőzsdekód → MIC (pl. OpenFIGI `GY` → `XETR`). */
export type ExchangeCodeMaps = ReadonlyMap<KnownProviderId, ReadonlyMap<string, string>>;

export class ExchangeCodeLoadError extends Error {
  constructor() {
    super('provider_exchange_codes select failed');
    this.name = 'ExchangeCodeLoadError';
  }
}

export interface ExchangeCodeRow {
  readonly provider_id: string;
  readonly provider_code: string;
  readonly mic: string;
}

/** Sorok → szolgáltatónkénti térkép. Az ismeretlen szolgáltató sorát kihagyja; a MIC szóközeit levágja (`char(4)`). */
export function groupExchangeCodes(rows: readonly ExchangeCodeRow[]): ExchangeCodeMaps {
  const maps = new Map<KnownProviderId, Map<string, string>>();
  for (const row of rows) {
    if (!isKnownProviderId(row.provider_id)) continue;
    let map = maps.get(row.provider_id);
    if (!map) {
      map = new Map();
      maps.set(row.provider_id, map);
    }
    map.set(row.provider_code, row.mic.trim());
  }
  return maps;
}

/** A teljes `provider_exchange_codes` tábla betöltése (kis referenciatábla, ~80 sor). */
export async function loadExchangeCodeMaps(
  client: SupabaseClient<Database>,
): Promise<ExchangeCodeMaps> {
  const { data, error } = await client
    .from('provider_exchange_codes')
    .select('provider_id, provider_code, mic');
  if (error || !data) throw new ExchangeCodeLoadError();
  return groupExchangeCodes(data);
}
