import type { CurrencyCode } from '@/domain/shared/currency';
import type { DataDelay, ProviderId } from '@/domain/shared/data-point';
import type { Dec } from '@/domain/shared/decimal';
import type { IsoDate } from '@/domain/shared/period';
import type { ProviderListingRef } from './provider-refs';
import type { ProviderResult } from './provider-result';

/** Legutóbbi ár. A hiányzó mező `null`, soha nem 0. A mezők a Phase 06-ban véglegesülnek. */
export interface Quote {
  readonly price: Dec;
  readonly previousClose: Dec | null;
  readonly currency: CurrencyCode;
  /** ISO 8601 időbélyeg (UTC). */
  readonly quoteTime: string;
  readonly delay: DataDelay;
}

export interface PriceBar {
  readonly date: IsoDate;
  readonly open: Dec | null;
  readonly high: Dec | null;
  readonly low: Dec | null;
  readonly close: Dec;
  readonly adjustedClose: Dec | null;
  readonly volume: Dec | null;
}

export interface PriceRange {
  readonly from: IsoDate;
  readonly to: IsoDate;
  readonly interval: '1d' | '1wk' | '1mo';
}

export interface DividendEvent {
  readonly exDate: IsoDate;
  readonly payDate: IsoDate | null;
  readonly amount: Dec;
  readonly currency: CurrencyCode;
  readonly dividendType: 'regular' | 'special' | 'etf_distribution';
}

/** Részvényfelosztás: `ratioFrom` régi részvényből `ratioTo` új (4:1 → 1 → 4). Az értelmezés (valódi felosztás-e) a domain dolga. */
export interface SplitEvent {
  readonly effectiveDate: IsoDate;
  readonly ratioFrom: Dec;
  readonly ratioTo: Dec;
}

export interface MarketDataProvider {
  readonly id: ProviderId;
  getLatestQuote(listing: ProviderListingRef): Promise<ProviderResult<Quote>>;
  getHistoricalPrices(
    listing: ProviderListingRef,
    range: PriceRange,
  ): Promise<ProviderResult<PriceBar[]>>;
  getDividends?(listing: ProviderListingRef): Promise<ProviderResult<DividendEvent[]>>;
}
