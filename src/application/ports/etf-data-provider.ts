import type { CurrencyCode } from '@/domain/shared/currency';
import type { ProviderId } from '@/domain/shared/data-point';
import type { Dec } from '@/domain/shared/decimal';
import type { IsoDate } from '@/domain/shared/period';
import type { ProviderListingRef } from './provider-refs';
import type { ProviderResult } from './provider-result';

/** ETF-alapadatok (TER törtként: 0,20% = 0.0020). A mezők a Phase 09-ben véglegesülnek. */
export interface EtfProfile {
  /** `null`, ha a forrás nem adja (pl. Alpha Vantage `ETF_PROFILE`); a név ilyenkor a jegyzésből jön. */
  readonly name: string | null;
  readonly issuer: string | null;
  readonly domicileCountry: string | null;
  readonly baseCurrency: CurrencyCode | null;
  readonly benchmarkName: string | null;
  readonly ter: Dec | null;
  readonly distributionPolicy: 'accumulating' | 'distributing' | 'unknown';
  readonly replicationMethod: 'physical_full' | 'physical_sampling' | 'synthetic_swap' | 'unknown';
}

export interface EtfHolding {
  readonly name: string;
  readonly ticker: string | null;
  readonly isin: string | null;
  /** Súly törtként (0.05 = 5%). */
  readonly weight: Dec;
  readonly sector: string | null;
  readonly countryCode: string | null;
}

export interface EtfHoldingsSnapshot {
  readonly asOfDate: IsoDate;
  readonly holdings: readonly EtfHolding[];
}

export interface EtfDataProvider {
  readonly id: ProviderId;
  getEtfProfile(listing: ProviderListingRef): Promise<ProviderResult<EtfProfile>>;
  getHoldings?(listing: ProviderListingRef): Promise<ProviderResult<EtfHoldingsSnapshot>>;
}
