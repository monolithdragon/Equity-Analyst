import type { DataSources } from '@/application/ports/data-sources';
import type { ListingRepository } from '@/application/ports/repositories';
import { ValidationError } from '@/application/errors';
import type { CurrencyCode } from '@/domain/shared/currency';

export const SEARCH_QUERY_MAX_LENGTH = 64;
/** Ennyi helyi találat fölött nem kérdezzük a szolgáltatókat (kvótakímélés). */
export const LOCAL_RESULTS_ENOUGH = 5;
const LOCAL_LIMIT = 10;
const MAX_HITS = 30;

/** Egy keresési találat: már tárolt jegyzés vagy szolgáltatói jelölt. */
export interface InstrumentSearchHit {
  readonly source: 'stored' | 'provider';
  /** Tárolt jegyzésnél az azonosítók; szolgáltatói jelöltnél `null`. */
  readonly listingId: string | null;
  readonly instrumentId: string | null;
  readonly name: string;
  readonly symbol: string;
  readonly exchangeMic: string | null;
  readonly exchangeName: string | null;
  readonly tradingCurrency: CurrencyCode | null;
  readonly instrumentType: 'stock' | 'etf' | null;
  readonly isin: string | null;
  readonly figi: string | null;
  readonly shareClassFigi: string | null;
  /**
   * Hozzáadható-e: tőzsde, pénznem és típus ismert (pénznem nélkül nem adható hozzá – Phase 06 18. fejezet).
   * Tárolt jegyzésnél `false` (már hozzá van adva).
   */
  readonly addable: boolean;
}

export type RemoteSearchStatus = 'used' | 'skipped' | 'not_found' | 'quota_exhausted' | 'failed';

export interface SearchInstrumentsResult {
  readonly hits: readonly InstrumentSearchHit[];
  readonly remote: RemoteSearchStatus;
  /** A szolgáltatói találatok elsődleges forrása (pl. `twelve_data`), ha volt. */
  readonly remoteProviderId: string | null;
}

const key = (mic: string | null, symbol: string) => `${mic ?? '-'}|${symbol.toUpperCase()}`;

/**
 * Instrumentumkeresés (T-06-12): előbb a helyi adatbázis; ha kevés a találat, a szolgáltatói keresési lánc.
 * A szolgáltatói hiba nem hiba a felhasználónak: a helyi találatok megmaradnak, és a `remote` jelzi az okot.
 */
export function makeSearchInstruments(deps: {
  readonly listings: ListingRepository;
  readonly dataSources: DataSources;
}) {
  return {
    async execute(rawQuery: string, signal?: AbortSignal): Promise<SearchInstrumentsResult> {
      const query = rawQuery.trim();
      if (query.length === 0 || query.length > SEARCH_QUERY_MAX_LENGTH) {
        throw new ValidationError(
          `A keresett kifejezés 1–${SEARCH_QUERY_MAX_LENGTH} karakter lehet.`,
        );
      }

      const stored = await deps.listings.search(query, LOCAL_LIMIT);
      const hits: InstrumentSearchHit[] = stored.map((listing) => ({
        source: 'stored',
        listingId: listing.id,
        instrumentId: listing.instrumentId,
        name: listing.instrumentName,
        symbol: listing.symbol,
        exchangeMic: listing.exchangeMic,
        exchangeName: listing.exchangeName,
        tradingCurrency: listing.tradingCurrency,
        instrumentType: listing.instrumentType,
        isin: null,
        figi: listing.figi,
        shareClassFigi: null,
        addable: false,
      }));
      if (stored.length >= LOCAL_RESULTS_ENOUGH)
        return { hits, remote: 'skipped', remoteProviderId: null };

      const remote = await deps.dataSources.searchInstruments(query, signal);
      if (!remote.ok) {
        const status: RemoteSearchStatus =
          remote.error.code === 'NOT_FOUND'
            ? 'not_found'
            : remote.error.code === 'QUOTA_EXHAUSTED'
              ? 'quota_exhausted'
              : 'failed';
        return { hits, remote: status, remoteProviderId: null };
      }

      const known = new Set(hits.map((hit) => key(hit.exchangeMic, hit.symbol)));
      for (const candidate of remote.data) {
        const candidateKey = key(candidate.exchangeMic, candidate.symbol);
        if (known.has(candidateKey)) continue;
        known.add(candidateKey);
        hits.push({
          source: 'provider',
          listingId: null,
          instrumentId: null,
          name: candidate.name,
          symbol: candidate.symbol,
          exchangeMic: candidate.exchangeMic,
          exchangeName: null,
          tradingCurrency: candidate.tradingCurrency,
          instrumentType: candidate.instrumentType,
          isin: candidate.isin,
          figi: candidate.figi,
          shareClassFigi: candidate.shareClassFigi,
          addable:
            candidate.exchangeMic !== null &&
            candidate.tradingCurrency !== null &&
            candidate.instrumentType !== null,
        });
      }
      return {
        hits: hits.slice(0, MAX_HITS),
        remote: 'used',
        remoteProviderId: remote.provenance.providerId,
      };
    },
  };
}

export type SearchInstruments = ReturnType<typeof makeSearchInstruments>;
