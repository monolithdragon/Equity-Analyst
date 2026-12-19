import type { CurrencyCode } from '@/domain/shared/currency';
import type { ProviderId } from '@/domain/shared/data-point';
import type { ProviderResult } from './provider-result';

/** Keresési találat egy szolgáltatótól, normalizálva. A mezők a Phase 06-ban (T-06-xx) véglegesülnek. */
export interface InstrumentCandidate {
  readonly name: string;
  readonly symbol: string;
  readonly exchangeMic: string | null;
  readonly tradingCurrency: CurrencyCode | null;
  readonly instrumentType: 'stock' | 'etf' | null;
  readonly isin: string | null;
  readonly providerSymbol: string;
}

export interface InstrumentSearchProvider {
  readonly id: ProviderId;
  search(query: string, signal?: AbortSignal): Promise<ProviderResult<InstrumentCandidate[]>>;
}
