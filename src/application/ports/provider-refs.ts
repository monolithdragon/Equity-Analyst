import type { CurrencyCode } from '@/domain/shared/currency';
import type { ProviderId } from '@/domain/shared/data-point';

/** Egy jegyzés hivatkozása egy adott szolgáltatónál (pl. Alpha Vantage: `SAP.DEX`). A Phase 06-ban bővül. */
export interface ProviderListingRef {
  readonly listingId: string;
  readonly providerId: ProviderId;
  readonly providerSymbol: string;
  readonly exchangeMic: string;
  readonly tradingCurrency: CurrencyCode;
}

/** Egy instrumentum (vállalat / alap) hivatkozása egy adott szolgáltatónál (pl. SEC CIK, LEI). A Phase 06-ban bővül. */
export interface ProviderInstrumentRef {
  readonly instrumentId: string;
  readonly providerId: ProviderId;
  readonly identifierType: 'CIK' | 'LEI' | 'ISIN' | 'SYMBOL';
  readonly identifier: string;
}
