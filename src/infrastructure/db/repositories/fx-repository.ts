import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { FxRateRepository } from '@/application/ports/repositories';
import { currencyCode } from '@/domain/shared/currency';
import { isIsoDate } from '@/domain/shared/period';
import type { Database } from '@/infrastructure/db/database.types';
import {
  charColumn,
  fromNumericRequired,
  RepositoryError,
  toNumeric,
} from '@/infrastructure/db/numeric';

const DAY_MS = 86_400_000;

function daysBefore(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * `fx_rates` (megosztott piaci adat; secret kulcsos kliens). A PK (`base`, `quote`, `rate_date`, `provider_id`):
 * a Frankfurter ECB- és MNB-forrása ugyanazzal a `frankfurter` azonosítóval fut, ezért ugyanarra a párra és napra
 * a később írt forrás felülírja a korábbit; hogy melyik, azt a `source_ref` (ECB / MNB) mutatja.
 */
export function createFxRateRepository(client: SupabaseClient<Database>): FxRateRepository {
  return {
    async upsert(rates, provenance) {
      if (rates.length === 0) return;
      const { error } = await client.from('fx_rates').upsert(
        rates.map((rate) => ({
          base_currency: rate.base,
          quote_currency: rate.quote,
          rate_date: rate.rateDate,
          provider_id: provenance.providerId,
          rate: toNumeric(rate.rate),
          source_ref: provenance.sourceRef ?? null,
          fetched_at: provenance.fetchedAt,
        })),
        { onConflict: 'base_currency,quote_currency,rate_date,provider_id' },
      );
      if (error) throw new RepositoryError('fx_rates.upsert');
    },

    async findOnOrBefore(base, quote, date, maxDaysBack) {
      if (!isIsoDate(date) || !Number.isInteger(maxDaysBack) || maxDaysBack < 0) {
        throw new RepositoryError('fx_rates.findOnOrBefore.input');
      }
      const { data, error } = await client
        .from('fx_rates')
        .select('base_currency, quote_currency, rate_date, rate::text, provider_id, fetched_at')
        .eq('base_currency', base)
        .eq('quote_currency', quote)
        .lte('rate_date', date)
        .gte('rate_date', daysBefore(date, maxDaysBack))
        .order('rate_date', { ascending: false })
        .order('fetched_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new RepositoryError('fx_rates.findOnOrBefore');
      if (!data) return null;
      return {
        base: currencyCode(charColumn(data.base_currency)),
        quote: currencyCode(charColumn(data.quote_currency)),
        rateDate: data.rate_date,
        rate: fromNumericRequired(data.rate),
        providerId: data.provider_id,
        fetchedAt: new Date(data.fetched_at).toISOString(),
      };
    },
  };
}
