import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ListingRepository, StoredListing } from '@/application/ports/repositories';
import { currencyCode } from '@/domain/shared/currency';
import type { Database } from '@/infrastructure/db/database.types';
import { charColumn, RepositoryError } from '@/infrastructure/db/numeric';

const LISTING_SELECT =
  'id, instrument_id, exchange_mic, symbol, trading_currency, figi, is_primary, instruments!inner(name, instrument_type), exchanges!inner(name), provider_symbols(provider_id, provider_symbol)';

interface ListingRow {
  id: string;
  instrument_id: string;
  exchange_mic: string;
  symbol: string;
  trading_currency: string;
  figi: string | null;
  is_primary: boolean;
  instruments: { name: string; instrument_type: 'stock' | 'etf' };
  exchanges: { name: string };
  provider_symbols: { provider_id: string; provider_symbol: string }[];
}

function toStoredListing(row: ListingRow): StoredListing {
  return {
    id: row.id,
    instrumentId: row.instrument_id,
    instrumentName: row.instruments.name,
    instrumentType: row.instruments.instrument_type,
    exchangeMic: charColumn(row.exchange_mic),
    exchangeName: row.exchanges.name,
    symbol: row.symbol,
    tradingCurrency: currencyCode(charColumn(row.trading_currency)),
    figi: row.figi,
    isPrimary: row.is_primary,
    providerSymbols: Object.fromEntries(
      row.provider_symbols.map((entry) => [entry.provider_id, entry.provider_symbol]),
    ),
  };
}

/** A `LIKE`/`ILIKE` különleges karakterei (`%`, `_`, `\`) szó szerint értendők a keresőszóban. */
export function escapeLikePattern(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** `listings` + `provider_symbols` (megosztott piaci adat; secret kulcsos kliens). */
export function createListingRepository(client: SupabaseClient<Database>): ListingRepository {
  async function selectListings(
    build: (query: ReturnType<typeof base>) => PromiseLike<{ data: unknown; error: unknown }>,
    operation: string,
  ) {
    const { data, error } = await build(base());
    if (error) throw new RepositoryError(operation);
    return ((data ?? []) as ListingRow[]).map(toStoredListing);
  }
  const base = () => client.from('listings').select(LISTING_SELECT);

  return {
    async upsert(listing) {
      const { data, error } = await client
        .from('listings')
        .upsert(
          {
            instrument_id: listing.instrumentId,
            exchange_mic: listing.exchangeMic,
            symbol: listing.symbol,
            trading_currency: listing.tradingCurrency,
            figi: listing.figi,
            is_primary: listing.isPrimary,
          },
          { onConflict: 'exchange_mic,symbol' },
        )
        .select('id')
        .single();
      if (error || !data) throw new RepositoryError('listings.upsert');
      return data.id;
    },

    async upsertProviderSymbol(listingId, providerId, providerSymbol) {
      const { error } = await client
        .from('provider_symbols')
        .upsert(
          { listing_id: listingId, provider_id: providerId, provider_symbol: providerSymbol },
          { onConflict: 'listing_id,provider_id' },
        );
      if (error) throw new RepositoryError('provider_symbols.upsert');
    },

    async findById(listingId) {
      const rows = await selectListings(
        (query) => query.eq('id', listingId).limit(1),
        'listings.findById',
      );
      return rows[0] ?? null;
    },

    async findByExchangeSymbol(exchangeMic, symbol) {
      const rows = await selectListings(
        (query) => query.eq('exchange_mic', exchangeMic).eq('symbol', symbol).limit(1),
        'listings.findByExchangeSymbol',
      );
      return rows[0] ?? null;
    },

    async findByInstrument(instrumentId) {
      return selectListings(
        (query) =>
          query
            .eq('instrument_id', instrumentId)
            .order('is_primary', { ascending: false })
            .order('exchange_mic'),
        'listings.findByInstrument',
      );
    },

    async listPrimary(instrumentType, limit) {
      if (limit < 1) return [];
      return selectListings(
        (query) =>
          query
            .eq('is_primary', true)
            .eq('instruments.instrument_type', instrumentType)
            .order('symbol')
            .limit(limit),
        'listings.listPrimary',
      );
    },

    async search(text, limit) {
      const pattern = escapeLikePattern(text.trim());
      if (pattern.length === 0 || limit < 1) return [];
      // Két lekérdezés: a ticker eleje és a név bármely része (az embedded tábla és a saját oszlop nem kombinálható egy `or`-ban).
      const [bySymbol, byName] = await Promise.all([
        selectListings(
          (query) => query.ilike('symbol', `${pattern}%`).order('symbol').limit(limit),
          'listings.search.symbol',
        ),
        selectListings(
          (query) => query.ilike('instruments.name', `%${pattern}%`).order('symbol').limit(limit),
          'listings.search.name',
        ),
      ]);
      const seen = new Set<string>();
      return [...bySymbol, ...byName]
        .filter((listing) => !seen.has(listing.id) && seen.add(listing.id))
        .slice(0, limit);
    },
  };
}
