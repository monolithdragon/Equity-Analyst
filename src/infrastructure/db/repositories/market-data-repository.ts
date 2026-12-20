import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { MarketDataRepository, StoredPriceBar } from '@/application/ports/repositories';
import { currencyCode } from '@/domain/shared/currency';
import type { DataQuality } from '@/domain/shared/data-point';
import type { Database } from '@/infrastructure/db/database.types';
import {
  charColumn,
  fromNumeric,
  fromNumericRequired,
  RepositoryError,
  toNumeric,
  toNumericOrNull,
} from '@/infrastructure/db/numeric';

/** A PostgREST (`max_rows`) egy kérésre legfeljebb ennyi sort ad; az idősort lapozva olvassuk. */
export const PAGE_SIZE = 1000;
/** Írásnál egy kérésben legfeljebb ennyi sor (a kérés mérete miatt). */
export const WRITE_CHUNK_SIZE = 500;

function chunks<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size)
    result.push(items.slice(index, index + size));
  return result;
}

/** `market_quotes`, `historical_prices`, `dividends` (megosztott piaci adat; secret kulcsos kliens). */
export function createMarketDataRepository(client: SupabaseClient<Database>): MarketDataRepository {
  return {
    async upsertQuote(listingId, quote, provenance) {
      const { error } = await client.from('market_quotes').upsert(
        {
          listing_id: listingId,
          price: toNumeric(quote.price),
          previous_close: toNumericOrNull(quote.previousClose),
          currency: quote.currency,
          quote_time: quote.quoteTime,
          delay: quote.delay,
          provider_id: provenance.providerId,
          fetched_at: provenance.fetchedAt,
        },
        { onConflict: 'listing_id' },
      );
      if (error) throw new RepositoryError('market_quotes.upsert');
    },

    async getQuote(listingId) {
      const { data, error } = await client
        .from('market_quotes')
        .select(
          'price::text, previous_close::text, currency, quote_time, delay, provider_id, fetched_at, data_providers!inner(default_quality)',
        )
        .eq('listing_id', listingId)
        .maybeSingle();
      if (error) throw new RepositoryError('market_quotes.get');
      if (!data) return null;
      return {
        quote: {
          price: fromNumericRequired(data.price),
          previousClose: fromNumeric(data.previous_close),
          currency: currencyCode(charColumn(data.currency)),
          quoteTime: new Date(data.quote_time).toISOString(),
          delay: data.delay,
        },
        provenance: {
          providerId: data.provider_id,
          fetchedAt: new Date(data.fetched_at).toISOString(),
          asOf: new Date(data.quote_time).toISOString().slice(0, 10),
          delay: data.delay,
          quality: data.data_providers.default_quality as DataQuality,
        },
      };
    },

    async upsertPriceBars(listingId, interval, currency, bars, provenance) {
      const rows = bars.map((bar) => ({
        listing_id: listingId,
        interval,
        price_date: bar.date,
        open: toNumericOrNull(bar.open),
        high: toNumericOrNull(bar.high),
        low: toNumericOrNull(bar.low),
        close: toNumeric(bar.close),
        adjusted_close: toNumericOrNull(bar.adjustedClose),
        volume: toNumericOrNull(bar.volume),
        currency,
        provider_id: provenance.providerId,
        fetched_at: provenance.fetchedAt,
      }));
      for (const chunk of chunks(rows, WRITE_CHUNK_SIZE)) {
        const { error } = await client
          .from('historical_prices')
          .upsert(chunk, { onConflict: 'listing_id,interval,price_date' });
        if (error) throw new RepositoryError('historical_prices.upsert');
      }
    },

    async getPriceBars(listingId, range) {
      const bars: StoredPriceBar[] = [];
      for (let offset = 0; ; offset += PAGE_SIZE) {
        const { data, error } = await client
          .from('historical_prices')
          .select(
            'price_date, open::text, high::text, low::text, close::text, adjusted_close::text, volume::text, currency, provider_id',
          )
          .eq('listing_id', listingId)
          .eq('interval', range.interval)
          .gte('price_date', range.from)
          .lte('price_date', range.to)
          .order('price_date', { ascending: true })
          .range(offset, offset + PAGE_SIZE - 1);
        if (error) throw new RepositoryError('historical_prices.get');
        for (const row of data) {
          bars.push({
            date: row.price_date,
            open: fromNumeric(row.open),
            high: fromNumeric(row.high),
            low: fromNumeric(row.low),
            close: fromNumericRequired(row.close),
            adjustedClose: fromNumeric(row.adjusted_close),
            volume: fromNumeric(row.volume),
            currency: currencyCode(charColumn(row.currency)),
            providerId: row.provider_id,
          });
        }
        if (data.length < PAGE_SIZE) return bars;
      }
    },

    async getLatestPriceDate(listingId, interval) {
      const { data, error } = await client
        .from('historical_prices')
        .select('price_date')
        .eq('listing_id', listingId)
        .eq('interval', interval)
        .order('price_date', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new RepositoryError('historical_prices.latestDate');
      return data?.price_date ?? null;
    },

    async upsertDividends(listingId, events, provenance) {
      if (events.length === 0) return;
      const rows = events.map((event) => ({
        listing_id: listingId,
        ex_date: event.exDate,
        pay_date: event.payDate,
        amount: toNumeric(event.amount),
        currency: event.currency,
        dividend_type: event.dividendType,
        provider_id: provenance.providerId,
        source_ref: provenance.sourceRef ?? null,
        fetched_at: provenance.fetchedAt,
        data_quality: provenance.quality,
      }));
      for (const chunk of chunks(rows, WRITE_CHUNK_SIZE)) {
        const { error } = await client
          .from('dividends')
          .upsert(chunk, { onConflict: 'listing_id,ex_date,dividend_type,provider_id' });
        if (error) throw new RepositoryError('dividends.upsert');
      }
    },

    async getDividends(listingId) {
      const { data, error } = await client
        .from('dividends')
        .select('ex_date, pay_date, amount::text, currency, dividend_type')
        .eq('listing_id', listingId)
        .order('ex_date', { ascending: false })
        .limit(PAGE_SIZE);
      if (error) throw new RepositoryError('dividends.get');
      return data.map((row) => ({
        exDate: row.ex_date,
        payDate: row.pay_date,
        amount: fromNumericRequired(row.amount),
        currency: currencyCode(charColumn(row.currency)),
        dividendType: row.dividend_type as 'regular' | 'special' | 'etf_distribution',
      }));
    },

    async getDividendsFetchedAt(listingId) {
      const { data, error } = await client
        .from('dividends')
        .select('fetched_at')
        .eq('listing_id', listingId)
        .order('fetched_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new RepositoryError('dividends.fetchedAt');
      return data ? new Date(data.fetched_at).toISOString() : null;
    },
  };
}
