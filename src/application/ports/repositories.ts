import type { CurrencyCode } from '@/domain/shared/currency';
import type { DataQuality, Provenance, ProviderId } from '@/domain/shared/data-point';
import type { IsoDate, PeriodType } from '@/domain/shared/period';
import type { FxRate } from './currency-exchange-provider';
import type { NormalizedStatements } from './financial-statements-provider';
import type {
  DividendEvent,
  PriceBar,
  PriceRange,
  Quote,
  SplitEvent,
} from './market-data-provider';

/**
 * Az adatbázis-repository-k portjai (Phase 06, T-06-11). Az application réteg csak ezeket ismeri; a megvalósítás
 * a `src/infrastructure/db/repositories/*` (Supabase, secret kulcsos kliens – megosztott piaci adat).
 * A pénzügyi értékek mindig `Dec`-ként jönnek ki (az adatbázisból `::text`-ként olvasva, pontosan).
 */

export type IdentifierType = 'ISIN' | 'CIK' | 'LEI' | 'FIGI_SHARE_CLASS' | 'FIGI_COMPOSITE';

export interface InstrumentIdentifier {
  readonly idType: IdentifierType;
  readonly value: string;
}

export interface NewInstrument {
  readonly instrumentType: 'stock' | 'etf';
  readonly name: string;
  readonly countryCode: string | null;
  readonly providerId: ProviderId;
  readonly fetchedAt: string;
  readonly quality: DataQuality;
}

export interface StoredInstrument {
  readonly id: string;
  readonly instrumentType: 'stock' | 'etf';
  readonly name: string;
  readonly countryCode: string | null;
  readonly identifiers: readonly InstrumentIdentifier[];
}

export interface InstrumentRepository {
  findById(instrumentId: string): Promise<StoredInstrument | null>;
  /** Az azonosító (pl. ISIN) alapján már tárolt instrumentum azonosítója. */
  findIdByIdentifier(identifier: InstrumentIdentifier): Promise<string | null>;
  create(instrument: NewInstrument): Promise<string>;
  /** Az azonosítók hozzáadása; a már létező (bármely instrumentumhoz tartozó) azonosító kimarad. */
  addIdentifiers(instrumentId: string, identifiers: readonly InstrumentIdentifier[]): Promise<void>;
}

export interface NewListing {
  readonly instrumentId: string;
  readonly exchangeMic: string;
  readonly symbol: string;
  readonly tradingCurrency: CurrencyCode;
  readonly figi: string | null;
  readonly isPrimary: boolean;
}

export interface StoredListing {
  readonly id: string;
  readonly instrumentId: string;
  readonly instrumentName: string;
  readonly instrumentType: 'stock' | 'etf';
  readonly exchangeMic: string;
  readonly exchangeName: string;
  readonly symbol: string;
  readonly tradingCurrency: CurrencyCode;
  readonly figi: string | null;
  readonly isPrimary: boolean;
  /** Szolgáltató → a szolgáltató saját szimbóluma (pl. `alpha_vantage` → `SAP.DEX`). */
  readonly providerSymbols: Readonly<Record<string, string>>;
}

export interface ListingRepository {
  /** Beszúrás vagy frissítés (`exchange_mic`, `symbol`) szerint; a jegyzés azonosítóját adja. */
  upsert(listing: NewListing): Promise<string>;
  upsertProviderSymbol(
    listingId: string,
    providerId: ProviderId,
    providerSymbol: string,
  ): Promise<void>;
  findById(listingId: string): Promise<StoredListing | null>;
  findByExchangeSymbol(exchangeMic: string, symbol: string): Promise<StoredListing | null>;
  findByInstrument(instrumentId: string): Promise<StoredListing[]>;
  /** Az adott típusú instrumentumok elsődleges jegyzései név szerint (a részvény- / ETF-lista, T-07-12). */
  listPrimary(instrumentType: 'stock' | 'etf', limit: number): Promise<StoredListing[]>;
  /** Helyi keresés név vagy ticker szerint (kis- és nagybetű-független részszó). */
  search(query: string, limit: number): Promise<StoredListing[]>;
}

export interface StoredQuote {
  readonly quote: Quote;
  readonly provenance: Provenance;
}

export interface StoredPriceBar extends PriceBar {
  readonly currency: CurrencyCode;
  readonly providerId: ProviderId;
}

export interface MarketDataRepository {
  upsertQuote(listingId: string, quote: Quote, provenance: Provenance): Promise<void>;
  getQuote(listingId: string): Promise<StoredQuote | null>;
  upsertPriceBars(
    listingId: string,
    interval: PriceRange['interval'],
    currency: CurrencyCode,
    bars: readonly PriceBar[],
    provenance: Provenance,
  ): Promise<void>;
  getPriceBars(listingId: string, range: PriceRange): Promise<StoredPriceBar[]>;
  /** A legutóbbi tárolt nap (a növekményes frissítéshez); nincs adat → `null`. */
  getLatestPriceDate(listingId: string, interval: PriceRange['interval']): Promise<IsoDate | null>;
  upsertDividends(
    listingId: string,
    events: readonly DividendEvent[],
    provenance: Provenance,
  ): Promise<void>;
  getDividends(listingId: string): Promise<DividendEvent[]>;
  /** Az osztalékok legutóbbi lekérési ideje (a TTL-hez); nincs adat → `null`. */
  getDividendsFetchedAt(listingId: string): Promise<string | null>;
}

/**
 * A felhasználó saját megnyitási előzménye (`instrument_views`, RLS: csak a saját sorok). A megvalósítás a
 * bejelentkezett felhasználó munkamenetével dolgozik, ezért kérésenként jön létre (nem a megosztott container része).
 */
export interface InstrumentViewRepository {
  /** Upsert (`user_id`, `instrument_id`): az utolsó megnyitás ideje. */
  recordView(userId: string, instrumentId: string, viewedAt: string): Promise<void>;
  /** A legutóbb megnyitottak, a legfrissebb elöl. */
  listRecent(
    userId: string,
    limit: number,
  ): Promise<{ readonly instrumentId: string; readonly lastViewedAt: string }[]>;
}

/** Felosztástörténet instrumentumonként (T-07-14, ADR-0019). */
export interface SplitRepository {
  /** A lekérés eredménye: az események upsertje + a lekérés ténye (0 eseménnyel is). */
  save(instrumentId: string, events: readonly SplitEvent[], provenance: Provenance): Promise<void>;
  get(instrumentId: string): Promise<SplitEvent[]>;
  /** Az utolsó sikeres lekérés ideje; `null`: még nem kértük le (a felosztás ismeretlen, nem „nincs”). */
  getFetchedAt(instrumentId: string): Promise<string | null>;
}

export interface StatementRepository {
  /** Mindhárom kimutatás upsertje (`instrument_id`, `period_type`, `period_end`, `provider_id`) szerint. */
  upsert(
    instrumentId: string,
    statements: NormalizedStatements,
    provenance: Provenance,
  ): Promise<void>;
  /** Időszaktípusonként a legutóbbi `limit` időszak; több forrásnál mindegyiké (a választás az application dolga). */
  get(instrumentId: string, periodType: PeriodType, limit: number): Promise<StoredStatements[]>;
  /** A legutóbbi lekérés ideje (a TTL-hez); nincs adat → `null`. */
  getLatestFetchedAt(instrumentId: string): Promise<string | null>;
}

export interface StoredStatements {
  readonly providerId: ProviderId;
  readonly quality: DataQuality;
  readonly fetchedAt: string;
  readonly statements: NormalizedStatements;
}

export interface StoredFxRate extends FxRate {
  readonly providerId: ProviderId;
  readonly fetchedAt: string;
}

export interface FxRateRepository {
  upsert(rates: readonly FxRate[], provenance: Provenance): Promise<void>;
  /** A `date` napon vagy legfeljebb `maxDaysBack` nappal korábban érvényes legutóbbi árfolyam. */
  findOnOrBefore(
    base: CurrencyCode,
    quote: CurrencyCode,
    date: IsoDate,
    maxDaysBack: number,
  ): Promise<StoredFxRate | null>;
}

/** Egy adatszolgáltató tárolt beállításai (`data_providers`). */
export interface StoredProvider {
  readonly id: ProviderId;
  readonly name: string;
  readonly requiresApiKey: boolean;
  readonly isEnabled: boolean;
  readonly dailyLimit: number | null;
  readonly perMinuteLimit: number | null;
}

/** Egy szolgáltató utolsó naplózott eseménye (`data_update_logs`). */
export interface ProviderLogEvent {
  readonly providerId: ProviderId;
  readonly status:
    | 'success'
    | 'partial'
    | 'not_found'
    | 'rate_limited'
    | 'quota_exhausted'
    | 'failed'
    | 'skipped_fresh';
  readonly errorCode: string | null;
  readonly httpStatus: number | null;
  readonly requestedAt: string;
}

export interface ProviderStatusRepository {
  listProviders(): Promise<StoredProvider[]>;
  /** A napi kvótaablak felhasználása szolgáltatónként (a `dayStart` UTC-éjféltől). */
  getDailyUsage(dayStart: string): Promise<Readonly<Record<string, number>>>;
  /** Szolgáltatónként az utolsó sikeres és az utolsó hibás esemény. */
  getLastEvents(): Promise<
    Readonly<
      Record<
        string,
        {
          readonly lastSuccess: ProviderLogEvent | null;
          readonly lastError: ProviderLogEvent | null;
        }
      >
    >
  >;
}
